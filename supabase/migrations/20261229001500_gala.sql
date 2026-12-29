-- Stage 4: an admin presents the awards one by one. Each winner is counted and written down at the
-- moment it is revealed. Until then nothing tells who won, nor whether there is a tie or no votes.

create table public.gala_state (
  edition_id uuid primary key references public.editions (id) on delete cascade,
  award integer not null default 0, -- 0 is the opening, then each award, then the closing
  step integer not null default 0 check (step >= 0),
  started_at timestamptz not null default now()
);

alter table public.categories add column revealed_at timestamptz;

-- One row per winner: several if they tie, none if nobody voted.
create table public.winners (
  category_id uuid not null references public.categories (id) on delete cascade,
  finalist_id uuid not null,
  primary key (category_id, finalist_id),
  foreign key (finalist_id, category_id) references public.finalists (id, category_id) on delete cascade
);
create index on public.winners (finalist_id, category_id);

-- The group's videos, one per stage. The links are private: they are written by hand, never in the repo.
create table public.gala_videos (
  stage public.edition_stage primary key,
  youtube_id text not null check (youtube_id ~ '^[\w-]{11}$')
);

alter table public.gala_state enable row level security;
alter table public.winners enable row level security;
alter table public.gala_videos enable row level security;

-- The awards of an edition with their turn, starting at 1. Dropped categories leave no gap.
create function private.awards(p_edition_id uuid) returns table (category_id uuid, award integer, revealed boolean)
language sql stable security definer set search_path = '' as $$
  select id, (row_number() over (order by position, id))::integer, revealed_at is not null
    from public.categories
   where edition_id = p_edition_id and status = 'selected'
$$;

-- An admin, during the gala, one change at a time.
create function private.lock_gala() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.lock_stage('gala');
  return v_edition.id;
end $$;

-- The same, once it started.
create function private.lock_started_gala() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_edition uuid := private.lock_gala();
begin
  if not exists (select 1 from public.gala_state where edition_id = v_edition) then
    raise exception 'gala_not_started';
  end if;
  return v_edition;
end $$;

-- Reading ------------------------------------------------------------------------------

-- winner_ids is null until the award is revealed, and empty if nobody voted.
create function public.admin_gala() returns table (
  category_id uuid, title text, description text, kind public.category_kind, revealed_at timestamptz, winner_ids uuid[]
)
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.require_stage('gala');
  return query
    select c.id, c.title, c.description, c.kind, c.revealed_at,
           case when c.revealed_at is not null then
             array(select w.finalist_id from public.winners w where w.category_id = c.id order by w.finalist_id)
           end
      from private.awards(v_edition.id) a
      join public.categories c on c.id = a.category_id
     order by a.award;
end $$;

-- Empty until the gala starts.
create function public.admin_gala_state() returns table (award integer, step integer, started_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.require_stage('gala');
  return query select s.award, s.step, s.started_at from public.gala_state s where s.edition_id = v_edition.id;
end $$;

create function public.admin_gala_videos() returns setof public.gala_videos
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query select * from public.gala_videos order by stage;
end $$;

-- Presenting ---------------------------------------------------------------------------

create function public.admin_order_awards(p_categories uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition uuid := private.lock_gala();
begin
  if exists (select 1 from public.gala_state where edition_id = v_edition) then
    raise exception 'gala_started';
  end if;
  if array(select unnest(p_categories) order by 1)
     is distinct from array(select category_id from private.awards(v_edition) order by 1) then
    raise exception 'awards_mismatch';
  end if;
  update public.categories c set position = o.position
    from unnest(p_categories) with ordinality o (id, position)
   where c.id = o.id;
end $$;

-- Fixes the order. Starting again changes nothing: the show goes on where it was.
create function public.admin_start_gala() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.gala_state (edition_id) values (private.lock_gala()) on conflict do nothing;
end $$;

-- Where the show is, to go on after a reload. Going on needs every award before it revealed.
create function public.admin_save_gala_step(p_award integer, p_step integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition uuid := private.lock_started_gala();
begin
  if p_award not between 0 and (select count(*) + 1 from private.awards(v_edition))
     or exists (select 1 from private.awards(v_edition) a where a.award < p_award and not a.revealed) then
    raise exception 'award_not_revealed';
  end if;
  update public.gala_state set award = p_award, step = p_step where edition_id = v_edition;
end $$;

-- The only place where votes are counted. The first time it writes the winners down; after that it
-- only reads them. The awards before it must be revealed, so nobody can jump to the last one.
create function public.reveal_winner(p_category uuid) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare
  v_edition uuid := private.lock_started_gala();
  v_award integer;
  v_revealed boolean;
begin
  select a.award, a.revealed into v_award, v_revealed from private.awards(v_edition) a where a.category_id = p_category;
  if v_award is null
     or exists (select 1 from private.awards(v_edition) a where a.award < v_award and not a.revealed) then
    raise exception 'not_this_award';
  end if;
  if not v_revealed then
    insert into public.winners (category_id, finalist_id)
    select p_category, t.finalist_id
      from (select v.finalist_id, rank() over (order by count(*) desc) as place
              from public.votes v where v.category_id = p_category group by v.finalist_id) t
     where t.place = 1;
    update public.categories set revealed_at = now() where id = p_category;
    -- Even if its last step could not be saved.
    update public.gala_state set step = case when award = v_award then step else 0 end, award = v_award
     where edition_id = v_edition;
  end if;
  return array(select finalist_id from public.winners where category_id = p_category order by finalist_id);
end $$;

-- Ends the edition, and with it the secret: from now on every member can see the winners.
create function public.admin_finish_gala() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition uuid := private.lock_started_gala();
begin
  if exists (select 1 from private.awards(v_edition) a where not a.revealed) then
    raise exception 'award_not_revealed';
  end if;
  update public.editions set stage = 'finished' where id = v_edition;
end $$;

grant execute on function
  public.admin_gala(),
  public.admin_gala_state(),
  public.admin_gala_videos(),
  public.admin_order_awards(uuid[]),
  public.admin_start_gala(),
  public.admin_save_gala_step(integer, integer),
  public.reveal_winner(uuid),
  public.admin_finish_gala()
to authenticated;
