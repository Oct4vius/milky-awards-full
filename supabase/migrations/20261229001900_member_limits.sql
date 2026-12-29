-- How much one member can leave behind. The whole group shares 1 GB of storage and one list of people.
--   files: stored at once, in an edition. Links to YouTube do not count.
--   new_people: added while nominating, in an edition.
create function private.member_limits() returns table (files integer, new_people integer)
language sql immutable set search_path = '' as $$ select 10, 10 $$;

-- Files ----------------------------------------------------------------------------------

-- A reserved path lasts an hour. Storage may still take a file there for two more, if it was asked to
-- in time.
create or replace function private.can_upload_clip(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clip_uploads u
     where u.path = p_path and u.member_id = private.current_member_id() and u.created_at > now() - interval '1 hour'
  ) and exists (
    select 1 from public.editions e where e.stage = 'nominations' and private.stage_deadline(e) > now()
  )
$$;

-- Raises if this member has no room for one more file. Counts those that are there and those that may
-- still arrive.
create function private.assert_file_room(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Two uploads prepared at once would not see each other.
  perform pg_advisory_xact_lock(hashtextextended(p_member::text, 4));
  if (select count(*) from public.clip_uploads u
        join public.categories g on g.id = u.category_id
        join public.editions e on e.id = g.edition_id and e.stage <> 'finished'
       where u.member_id = p_member
         and (u.created_at > now() - interval '3 hours'
              or exists (select 1 from storage.objects o where o.bucket_id = 'clips' and o.name = u.path)))
     >= (select files from private.member_limits()) then
    raise exception 'too_many_files';
  end if;
end $$;

-- Same as before, except for the limit.
create or replace function public.prepare_clip_upload(p_category uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_path text;
begin
  perform private.require_nominable(p_category, 'moment');
  perform private.assert_clip_room(p_category, v_me);
  perform private.assert_file_room(v_me);
  insert into public.clip_uploads (member_id, category_id) values (v_me, p_category) returning path into v_path;
  return v_path;
end $$;

-- People ---------------------------------------------------------------------------------

-- Only how many. Who they were would tell whom this member nominated, so no function returns it.
create table public.added_people (
  edition_id uuid references public.editions (id) on delete cascade,
  member_id uuid references public.members (id),
  total integer not null,
  primary key (edition_id, member_id)
);
create index on public.added_people (member_id);
alter table public.added_people enable row level security;

-- Same as before, except for the limit.
create or replace function public.nominate_new_person(p_category uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_person uuid;
  v_total integer;
begin
  perform private.require_nominable(p_category, 'person');
  v_person := private.add_person(p_name);
  perform private.save_nomination(p_category, v_me, v_person, null);
  insert into public.added_people as a (edition_id, member_id, total)
  select g.edition_id, v_me, 1 from public.categories g where g.id = p_category
  on conflict (edition_id, member_id) do update set total = a.total + 1
  returning total into v_total;
  if v_total > (select new_people from private.member_limits()) then
    raise exception 'too_many_new_people';
  end if;
  return v_person;
end $$;
