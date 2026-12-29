-- Stage 2: each member nominates a few people or clips per category.
-- Tables have no grants on purpose: who nominated whom is a secret, also for admins.

-- The only place these numbers live. The web reads them from here.
--   finalists: how many go on to the vote, plus whoever ties for the last place.
--   nominations_per_category: how many each member can choose.
--   clips_per_category: how many each member can send. The space for files is small.
create function public.nomination_rules() returns table (
  finalists integer, min_candidates integer,
  clip_types text[], clip_max_bytes integer, clip_max_seconds integer,
  clip_title_min integer, clip_title_max integer,
  clips_per_category integer, nominations_per_category integer
)
language sql immutable set search_path = '' as $$
  select 4, 2, '{video/mp4,video/webm}'::text[], 20 * 1024 * 1024, 45, 3, 80, 5, 4
$$;

create type public.clip_status as enum ('pending', 'approved', 'rejected');

create table public.clips (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  author_id uuid not null references public.members (id),
  title text not null,
  -- Either a file in storage or a YouTube video.
  path text unique,
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  status public.clip_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (id, category_id),
  check (num_nonnulls(path, youtube_id) = 1)
);
create index on public.clips (author_id, category_id);

create table public.nominations (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  member_id uuid not null references public.members (id),
  person_id uuid references public.members (id),
  clip_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  unique (category_id, member_id, person_id),
  unique (category_id, member_id, clip_id),
  foreign key (clip_id, category_id) references public.clips (id, category_id) on delete cascade,
  check (num_nonnulls(person_id, clip_id) = 1),
  check (person_id <> member_id)
);
create index on public.nominations (member_id);
create index on public.nominations (person_id);
create index on public.nominations (clip_id, category_id);

alter table public.clips enable row level security;
alter table public.nominations enable row level security;

-- What a nominated person or clip is worth now. Only 'ready' ones can win a place.
--   pending: nobody has reviewed the clip. gone: an admin removed the person or rejected the clip.
create function private.candidate_state(p_person uuid, p_clip uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p_person is not null then
      (select case when m.active then 'ready' else 'gone' end from public.members m where m.id = p_person)
    else
      (select case c.status when 'approved' then 'ready' when 'pending' then 'pending' else 'gone' end
         from public.clips c where c.id = p_clip)
  end
$$;

-- The categories of the latest edition with what this member chose in each: people or clips,
-- depending on its kind. 'gone_names' are the ones that no longer count.
create function public.list_nominations() returns table (
  category_id uuid, title text, description text, kind public.category_kind,
  chosen_ids uuid[], chosen_names text[], gone_names text[]
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  return query
    with mine as (
      select n.category_id, n.created_at, n.id, coalesce(n.person_id, n.clip_id) as candidate,
             coalesce(m.display_name, k.title) as name,
             private.candidate_state(n.person_id, n.clip_id) <> 'gone' as stands
        from public.nominations n
        left join public.members m on m.id = n.person_id
        left join public.clips k on k.id = n.clip_id
       where n.member_id = v_me
    )
    select c.id, c.title, c.description, c.kind,
           coalesce(array_agg(o.candidate order by o.created_at, o.id) filter (where o.stands), '{}'),
           coalesce(array_agg(o.name order by o.created_at, o.id) filter (where o.stands), '{}'),
           coalesce(array_agg(o.name order by o.created_at, o.id) filter (where not o.stands), '{}')
      from public.categories c
      left join mine o on o.category_id = c.id
     where c.status = 'selected'
       and c.edition_id = (select e.id from public.editions e order by e.stage = 'finished', e.year desc limit 1)
     group by c.id
     order by c.position, c.id;
end $$;

-- How much of the current stage this member has done. One choice is enough for a category to be
-- done. No row if the stage has no steps.
create function public.my_progress() returns table (done integer, total integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_member();
  if exists (select 1 from public.editions where stage = 'nominations') then
    return query
      select (count(*) filter (where chosen_ids <> '{}'))::integer, count(*)::integer from public.list_nominations();
  end if;
end $$;

-- Raises unless the category takes nominations of this kind now.
create function private.require_nominable(p_category uuid, p_kind public.category_kind) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition_id uuid := private.require_open_stage('nominations');
  v_kind public.category_kind;
begin
  select kind into v_kind from public.categories
   where id = p_category and edition_id = v_edition_id and status = 'selected';
  if v_kind is null then
    raise exception 'category_not_found';
  end if;
  if v_kind <> p_kind then
    raise exception 'wrong_kind';
  end if;
end $$;

-- How many more this member can choose in a category.
create function private.nominations_left(p_category uuid, p_member uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select (select nominations_per_category from public.nomination_rules()) - count(*)::integer
    from public.nominations n
   where n.category_id = p_category and n.member_id = p_member
     and private.candidate_state(n.person_id, n.clip_id) <> 'gone'
$$;

-- Adds a choice. The ones that no longer count make room for it.
create function private.save_nomination(p_category uuid, p_member uuid, p_person uuid, p_clip uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Two choices at once would not see each other.
  perform pg_advisory_xact_lock(hashtextextended(p_member::text || p_category::text, 3));
  delete from public.nominations n
   where n.category_id = p_category and n.member_id = p_member
     and private.candidate_state(n.person_id, n.clip_id) = 'gone';
  if exists (
    select 1 from public.nominations n
     where n.category_id = p_category and n.member_id = p_member
       and coalesce(n.person_id, n.clip_id) = coalesce(p_person, p_clip)
  ) then
    return;
  end if;
  if private.nominations_left(p_category, p_member) <= 0 then
    raise exception 'too_many_nominations';
  end if;
  insert into public.nominations (category_id, member_id, person_id, clip_id)
  values (p_category, p_member, p_person, p_clip);
end $$;

-- Takes back a choice, of a person or a clip.
create function public.remove_nomination(p_category uuid, p_candidate uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  perform private.require_open_stage('nominations');
  delete from public.nominations
   where category_id = p_category and member_id = v_me and p_candidate in (person_id, clip_id);
end $$;

create function public.nominate_person(p_category uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  perform private.require_nominable(p_category, 'person');
  if p_person = v_me then
    raise exception 'self_nomination';
  end if;
  if not exists (select 1 from public.members where id = p_person and active) then
    raise exception 'person_not_found';
  end if;
  perform private.save_nomination(p_category, v_me, p_person, null);
end $$;

-- Adds someone who is not in the list and nominates them. Who added them is not kept: it would tell
-- who nominated them.
create function public.nominate_new_person(p_category uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_person uuid;
begin
  perform private.require_nominable(p_category, 'person');
  v_person := private.add_person(p_name);
  perform private.save_nomination(p_category, v_me, v_person, null);
  return v_person;
end $$;

grant execute on function
  public.nomination_rules(),
  public.list_nominations(),
  public.my_progress(),
  public.nominate_person(uuid, uuid),
  public.nominate_new_person(uuid, text),
  public.remove_nomination(uuid, uuid)
to authenticated;
