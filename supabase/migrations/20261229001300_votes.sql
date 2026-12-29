-- Stage 3: each member votes for one finalist per category.
-- The table has no grants on purpose: who voted for whom is a secret, also for admins. The winners
-- are not counted here: only the gala does it.

create table public.votes (
  category_id uuid not null references public.categories (id) on delete cascade,
  member_id uuid not null references public.members (id),
  finalist_id uuid not null,
  primary key (category_id, member_id),
  foreign key (finalist_id, category_id) references public.finalists (id, category_id) on delete cascade
);
create index on public.votes (member_id);
create index on public.votes (finalist_id, category_id);
alter table public.votes enable row level security;

-- The categories that can be voted, or could: those of the latest edition, once its vote starts.
create function private.voted_categories() returns setof public.categories
language sql stable security definer set search_path = '' as $$
  select c.*
    from public.categories c
    join (select * from public.editions order by stage = 'finished', year desc limit 1) e on e.id = c.edition_id
   where c.status = 'selected' and e.stage >= 'voting'
$$;

-- Each category with this member's own vote.
create function public.list_votes() returns table (
  category_id uuid, title text, description text, kind public.category_kind, finalist_id uuid
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  return query
    select c.id, c.title, c.description, c.kind, v.finalist_id
      from private.voted_categories() c
      left join public.votes v on v.category_id = c.id and v.member_id = v_me
     order by c.position, c.id;
end $$;

-- By name: any other order could tell who got more nominations.
--   mine: it is this member, or a clip that they sent.
create function public.list_finalists() returns table (
  id uuid, category_id uuid, name text, avatar_url text, path text, youtube_id text, mine boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  return query
    select f.id, f.category_id, coalesce(m.display_name, k.title), m.avatar_url, k.path, k.youtube_id,
           v_me = coalesce(f.person_id, k.author_id)
      from public.finalists f
      join private.voted_categories() c on c.id = f.category_id
      left join public.members m on m.id = f.person_id
      left join public.clips k on k.id = f.clip_id
     order by c.position, c.id, 3, f.id;
end $$;

-- Votes, or changes the vote. The finalist already says the category.
create function public.cast_vote(p_finalist uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_finalist public.finalists;
begin
  perform private.require_open_stage('voting');
  select f.* into v_finalist
    from public.finalists f
    join private.voted_categories() c on c.id = f.category_id
   where f.id = p_finalist;
  if v_finalist.id is null then
    raise exception 'finalist_not_found';
  end if;
  if v_finalist.person_id = v_me then
    raise exception 'self_vote';
  end if;
  insert into public.votes (category_id, member_id, finalist_id)
  values (v_finalist.category_id, v_me, v_finalist.id)
  on conflict (category_id, member_id) do update set finalist_id = excluded.finalist_id;
end $$;

-- Same as before, and also for the vote.
create or replace function public.my_progress() returns table (done integer, total integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_stage public.edition_stage;
begin
  perform private.require_member();
  select stage into v_stage from public.editions where stage <> 'finished';
  if v_stage = 'nominations' then
    return query
      select (count(*) filter (where chosen_ids <> '{}'))::integer, count(*)::integer from public.list_nominations();
  elsif v_stage = 'voting' then
    return query select count(finalist_id)::integer, count(*)::integer from public.list_votes();
  end if;
end $$;

grant execute on function
  public.list_votes(),
  public.list_finalists(),
  public.cast_vote(uuid)
to authenticated;
