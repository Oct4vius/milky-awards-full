-- End of stage 2: the finalists of each category, and on to the vote.

create table public.finalists (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  person_id uuid references public.members (id),
  clip_id uuid,
  unique (category_id, person_id),
  unique (category_id, clip_id),
  unique (id, category_id),
  foreign key (clip_id, category_id) references public.clips (id, category_id),
  check (num_nonnulls(person_id, clip_id) = 1)
);
create index on public.finalists (person_id);
create index on public.finalists (clip_id, category_id);
alter table public.finalists enable row level security;

-- The candidates of each category and whether they pass. The status and the closing both read it.
create function private.nomination_cut(p_edition_id uuid) returns table (
  category_id uuid, person_id uuid, clip_id uuid, passes boolean
)
language sql stable security definer set search_path = '' as $$
  select n.category_id, n.person_id, n.clip_id,
         rank() over (partition by n.category_id order by count(*) desc) <= (select finalists from public.nomination_rules())
    from public.nominations n
    join public.categories c on c.id = n.category_id
   where c.edition_id = p_edition_id and c.status = 'selected'
     and private.candidate_state(n.person_id, n.clip_id) = 'ready'
   group by n.category_id, n.person_id, n.clip_id
$$;

create function private.nomination_status(p_edition_id uuid) returns table (
  category_id uuid, title text, "position" integer, enough boolean, pending_clips integer
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.title, c.position,
         (select count(*) from private.nomination_cut(p_edition_id) n where n.category_id = c.id)
           >= (select min_candidates from public.nomination_rules()),
         (select count(*)::integer from public.clips k where k.category_id = c.id and k.status = 'pending')
    from public.categories c
   where c.edition_id = p_edition_id and c.status = 'selected'
$$;

-- What is missing to move on. Never how many nominations there are, nor for whom.
create function public.admin_nomination_status() returns table (
  category_id uuid, title text, enough boolean, pending_clips integer
)
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.require_stage('nominations');
  return query
    select s.category_id, s.title, s.enough, s.pending_clips
      from private.nomination_status(v_edition.id) s
     order by s.position, s.category_id;
end $$;

-- Like lock_stage, but its deadline must have passed: nobody can change anything any more.
create function private.lock_closed_stage(p_stage public.edition_stage) returns public.editions
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions := private.lock_stage(p_stage);
begin
  if coalesce(private.stage_deadline(v_edition) > now(), false) then
    raise exception 'stage_still_open';
  end if;
  return v_edition;
end $$;

create function public.admin_drop_category(p_category uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
  v_enough boolean;
begin
  perform private.require_admin();
  v_edition := private.lock_closed_stage('nominations');
  select enough into v_enough from private.nomination_status(v_edition.id) where category_id = p_category;
  if v_enough is null then
    raise exception 'category_not_found';
  end if;
  if v_enough then
    raise exception 'category_has_enough';
  end if;
  update public.categories set status = 'discarded', position = null where id = p_category;
end $$;

create function public.admin_close_nominations(p_voting_close_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
  v_all_enough boolean;
  v_pending integer;
begin
  perform private.require_admin();
  v_edition := private.lock_closed_stage('nominations');
  perform private.require_future(p_voting_close_at);

  select bool_and(enough), sum(pending_clips) into v_all_enough, v_pending
    from private.nomination_status(v_edition.id);
  if v_all_enough is null then
    raise exception 'no_categories';
  end if;
  if v_pending > 0 then
    raise exception 'pending_clips';
  end if;
  if not v_all_enough then
    raise exception 'not_enough_candidates';
  end if;

  insert into public.finalists (category_id, person_id, clip_id)
  select category_id, person_id, clip_id from private.nomination_cut(v_edition.id) where passes;

  update public.editions set stage = 'voting', voting_close_at = p_voting_close_at where id = v_edition.id;
end $$;

grant execute on function
  public.admin_nomination_status(),
  public.admin_drop_category(uuid),
  public.admin_close_nominations(timestamptz)
to authenticated;
