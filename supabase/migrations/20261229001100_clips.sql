-- Clips: a file in private storage or a YouTube video. An admin reviews them.
-- Who sent a clip is only for admins, so members never get an author, nor delete each other's files:
-- storage tells whoever deletes a file who uploaded it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'clips', 'clips', false, r.clip_max_bytes, r.clip_types from public.nomination_rules() r;

-- Paths that members may upload to. Random, so that a path says nothing about its author.
create table public.clip_uploads (
  path text primary key default gen_random_uuid()::text,
  member_id uuid not null references public.members (id),
  category_id uuid not null references public.categories (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.clip_uploads (member_id);
create index on public.clip_uploads (category_id);
alter table public.clip_uploads enable row level security;

-- Files --------------------------------------------------------------------------------

create function private.owns_clip_file(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clip_uploads u where u.path = p_path and u.member_id = private.current_member_id()
  )
$$;

create function private.can_upload_clip(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.owns_clip_file(p_path) and exists (
    select 1 from public.editions e where e.stage = 'nominations' and private.stage_deadline(e) > now()
  )
$$;

create function private.can_watch_clip(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or private.owns_clip_file(p_path) or (
    private.current_member_id() is not null
    and exists (select 1 from public.clips c where c.path = p_path and c.status = 'approved')
  )
$$;

create function private.can_delete_clip(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (private.is_admin() or private.owns_clip_file(p_path))
     and not exists (select 1 from public.clips c where c.path = p_path and c.status <> 'rejected')
$$;

create policy "members upload their clips" on storage.objects for insert to authenticated
  with check (bucket_id = 'clips' and private.can_upload_clip(name));
create policy "members watch clips" on storage.objects for select to authenticated
  using (bucket_id = 'clips' and private.can_watch_clip(name));
create policy "unused clips can be deleted" on storage.objects for delete to authenticated
  using (bucket_id = 'clips' and private.can_delete_clip(name));

-- Sending ------------------------------------------------------------------------------

-- The id of a YouTube video, or null if it is not a link to one.
create function private.youtube_id(p_url text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(
    substring(btrim(p_url) from '^(?:https?://)?youtu\.be/([A-Za-z0-9_-]{11})(?:[?&#/].*)?$'),
    substring(btrim(p_url) from '^(?:https?://)?(?:(?:www|m|music)\.)?youtube\.com/(?:watch\?(?:[^#]*&)?v=|shorts/|live/|embed/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$')
  )
$$;

-- Raises if this member cannot send more clips to this category. Rejected ones do not count.
create function private.assert_clip_room(p_category uuid, p_author uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Two clips sent at once would not see each other.
  perform pg_advisory_xact_lock(hashtextextended(p_author::text || p_category::text, 2));
  if (select count(*) from public.clips where category_id = p_category and author_id = p_author and status <> 'rejected')
     >= (select clips_per_category from public.nomination_rules()) then
    raise exception 'too_many_clips';
  end if;
end $$;

create function public.prepare_clip_upload(p_category uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_path text;
begin
  perform private.require_nominable(p_category, 'moment');
  perform private.assert_clip_room(p_category, v_me);
  insert into public.clip_uploads (member_id, category_id) values (v_me, p_category) returning path into v_path;
  return v_path;
end $$;

-- Sends a clip, from an uploaded file or a YouTube link. It becomes the nomination of its author
-- only if they have none that stands: sending more must not change what they chose.
create function public.submit_clip(
  p_category uuid, p_title text, p_path text, p_seconds numeric, p_youtube_url text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_title text := private.tidy(p_title);
  v_youtube_id text;
  v_rules record;
  v_id uuid;
begin
  perform private.require_nominable(p_category, 'moment');
  select * into v_rules from public.nomination_rules();
  if v_title is null or char_length(v_title) not between v_rules.clip_title_min and v_rules.clip_title_max then
    raise exception 'invalid_clip_title';
  end if;

  if p_youtube_url is not null then
    v_youtube_id := private.youtube_id(p_youtube_url);
    if v_youtube_id is null then
      raise exception 'invalid_link';
    end if;
  else
    if not exists (
      select 1 from public.clip_uploads u
        join storage.objects o on o.bucket_id = 'clips' and o.name = u.path
       where u.path = p_path and u.member_id = v_me and u.category_id = p_category
    ) then
      raise exception 'clip_missing';
    end if;
    -- The browser measures it, Postgres cannot. Cameras rarely stop at a whole second.
    if coalesce(floor(p_seconds) > v_rules.clip_max_seconds, true) then
      raise exception 'clip_too_long';
    end if;
  end if;

  perform private.assert_clip_room(p_category, v_me);
  insert into public.clips (category_id, author_id, title, path, youtube_id)
  values (p_category, v_me, v_title, case when v_youtube_id is null then p_path end, v_youtube_id)
  returning id into v_id;
  if not exists (
    select 1 from public.nominations n
     where n.category_id = p_category and n.member_id = v_me
       and private.candidate_state(n.person_id, n.clip_id) in ('ready', 'pending')
  ) then
    perform private.save_nomination(p_category, v_me, null, v_id);
  end if;
  return v_id;
end $$;

-- Takes back a clip that nobody has reviewed. Others may have chosen an approved one, so it stays.
create function public.withdraw_clip(p_clip uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_status public.clip_status;
begin
  perform private.require_open_stage('nominations');
  select status into v_status from public.clips where id = p_clip and author_id = v_me for update;
  if v_status = 'approved' then
    raise exception 'clip_already_approved';
  elsif v_status is distinct from 'pending' then
    raise exception 'clip_not_found';
  end if;
  delete from public.clips where id = p_clip;
end $$;

create function public.nominate_clip(p_category uuid, p_clip uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  perform private.require_nominable(p_category, 'moment');
  if not exists (
    select 1 from public.clips
     where id = p_clip and category_id = p_category
       and (status = 'approved' or (status = 'pending' and author_id = v_me))
  ) then
    raise exception 'clip_not_found';
  end if;
  perform private.save_nomination(p_category, v_me, null, p_clip);
end $$;

-- The approved clips of a category and the member's own.
create function public.list_clips(p_category uuid) returns table (
  id uuid, title text, path text, youtube_id text, status public.clip_status, mine boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  return query
    select c.id, c.title, c.path, c.youtube_id, c.status, c.author_id = v_me
      from public.clips c
     where c.category_id = p_category and (c.status = 'approved' or c.author_id = v_me)
     order by c.created_at, c.id;
end $$;

-- Files of this member that no clip uses. An hour of margin: another tab may be sending one.
create function public.my_unused_uploads() returns setof text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
begin
  return query
    select u.path from public.clip_uploads u
      join storage.objects o on o.bucket_id = 'clips' and o.name = u.path
     where u.member_id = v_me and u.created_at < now() - interval '1 hour' and private.can_delete_clip(u.path);
end $$;

-- Review -------------------------------------------------------------------------------

create function public.admin_list_clips() returns table (
  id uuid, category_title text, title text, path text, youtube_id text, status public.clip_status, author_name text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select c.id, g.title, c.title, c.path, c.youtube_id, c.status, m.display_name
      from public.clips c
      join public.categories g on g.id = c.category_id
      join public.editions e on e.id = g.edition_id and e.stage <> 'finished'
      join public.members m on m.id = c.author_id
     where c.status <> 'rejected'
     order by c.status, g.position, c.created_at, c.id;
end $$;

-- Works after the deadline too: the stage cannot end with clips waiting. Rejecting is final, since
-- the file can be deleted from then on.
create function public.admin_review_clip(p_clip uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.lock_stage('nominations');
  update public.clips c
     set status = case when p_approve then 'approved' else 'rejected' end::public.clip_status
    from public.categories g
   where c.id = p_clip and g.id = c.category_id and g.edition_id = v_edition.id and c.status <> 'rejected';
  if not found then
    raise exception 'clip_not_found';
  end if;
end $$;

grant execute on function
  private.can_upload_clip(text),
  private.can_watch_clip(text),
  private.can_delete_clip(text),
  public.prepare_clip_upload(uuid),
  public.submit_clip(uuid, text, text, numeric, text),
  public.withdraw_clip(uuid),
  public.nominate_clip(uuid, uuid),
  public.list_clips(uuid),
  public.my_unused_uploads(),
  public.admin_list_clips(),
  public.admin_review_clip(uuid, boolean)
to authenticated;
