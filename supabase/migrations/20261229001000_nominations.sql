-- Stage 2: each member nominates one person or clip per category.
-- Tables have no grants on purpose: who nominated whom is a secret, also for admins.

-- The only place these numbers live. The web reads them from here.
--   finalists: how many go on to the vote, plus whoever ties for the last place.
--   clips_per_category: how many each member can send. The space for files is small.
create function public.nomination_rules() returns table (
  finalists integer, min_candidates integer,
  clip_types text[], clip_max_bytes integer, clip_max_seconds integer,
  clip_title_min integer, clip_title_max integer, clips_per_category integer
)
language sql immutable set search_path = '' as $$
  select 4, 2, '{video/mp4,video/webm}'::text[], 20 * 1024 * 1024, 45, 3, 80, 5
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
  category_id uuid not null references public.categories (id) on delete cascade,
  member_id uuid not null references public.members (id),
  person_id uuid references public.members (id),
  clip_id uuid,
  created_at timestamptz not null default now(),
  primary key (category_id, member_id),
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
--   pending: nobody has reviewed the clip. person_gone, clip_rejected: an admin took it out.
create function private.candidate_state(p_person uuid, p_clip uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p_person is not null then
      (select case when m.active then 'ready' else 'person_gone' end from public.members m where m.id = p_person)
    else
      (select case c.status when 'approved' then 'ready' when 'pending' then 'pending' else 'clip_rejected' end
         from public.clips c where c.id = p_clip)
  end
$$;

-- What a member chose in each category of the latest edition, and whether it still stands.
create function private.member_choices(p_member uuid) returns table (
  category_id uuid, title text, description text, kind public.category_kind, "position" integer,
  person_id uuid, clip_id uuid, choice text, state text
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.title, c.description, c.kind, c.position, n.person_id, n.clip_id, coalesce(m.display_name, k.title),
         case when n.member_id is not null then private.candidate_state(n.person_id, n.clip_id) end
    from public.categories c
    left join public.nominations n on n.category_id = c.id and n.member_id = p_member
    left join public.members m on m.id = n.person_id
    left join public.clips k on k.id = n.clip_id
   where c.status = 'selected'
     and c.edition_id = (select e.id from public.editions e order by e.stage = 'finished', e.year desc limit 1)
$$;

-- 'choice' is the name to show. With a notice, it is what used to be chosen.
create function public.list_nominations() returns table (
  category_id uuid, title text, description text, kind public.category_kind,
  person_id uuid, clip_id uuid, choice text, notice text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  return query
    select c.category_id, c.title, c.description, c.kind,
           case when c.state in ('ready', 'pending') then c.person_id end,
           case when c.state in ('ready', 'pending') then c.clip_id end,
           c.choice,
           case when c.state not in ('ready', 'pending') then c.state end
      from private.member_choices(v_me) c
     order by c.position, c.category_id;
end $$;

-- How much of the current stage this member has done. No row if it has no steps.
create function public.my_progress() returns table (done integer, total integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  if exists (select 1 from public.editions where stage = 'nominations') then
    return query
      select (count(*) filter (where c.state in ('ready', 'pending')))::integer, count(*)::integer
        from private.member_choices(v_me) c;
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

-- Saves the choice, in place of the previous one.
create function private.save_nomination(p_category uuid, p_member uuid, p_person uuid, p_clip uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.nominations (category_id, member_id, person_id, clip_id)
  values (p_category, p_member, p_person, p_clip)
  on conflict (category_id, member_id) do update
    set person_id = excluded.person_id, clip_id = excluded.clip_id, created_at = now()
$$;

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
  public.nominate_new_person(uuid, text)
to authenticated;
