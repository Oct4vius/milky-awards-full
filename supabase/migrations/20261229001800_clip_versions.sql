-- What an admin approves is what everyone sees. A permission to upload that was asked for in time lasts
-- two hours and skips our rules, so the file of a clip can be replaced after its review. Storage gives
-- every file a new version, which nobody can choose.

alter table public.clips
  add column file_version text,
  add constraint file_has_version check ((path is null) = (file_version is null));

-- A file in use is only shown as it was sent. One that no clip uses, to whoever can delete it.
create function private.can_watch_clip(p_path text, p_version text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_delete_clip(p_path) or exists (
    select 1 from public.clips c
     where c.path = p_path and c.file_version = p_version and c.status <> 'rejected'
       and private.current_member_id() is not null
       and (c.status = 'approved' or c.author_id = private.current_member_id() or private.is_admin())
  )
$$;
grant execute on function private.can_watch_clip(text, text) to authenticated;

alter policy "members watch clips" on storage.objects
  using (bucket_id = 'clips' and private.can_watch_clip(name, version));
drop function private.can_watch_clip(text);

-- Same as before, except that it remembers the version of the file.
create or replace function public.submit_clip(
  p_category uuid, p_title text, p_path text, p_seconds numeric, p_youtube_url text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_member();
  v_title text := private.tidy(p_title);
  v_youtube_id text;
  v_version text;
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
    select o.version into v_version
      from public.clip_uploads u
      join storage.objects o on o.bucket_id = 'clips' and o.name = u.path
     where u.path = p_path and u.member_id = v_me and u.category_id = p_category;
    if v_version is null then
      raise exception 'clip_missing';
    end if;
    -- The browser measures it, Postgres cannot. Cameras rarely stop at a whole second.
    if coalesce(floor(p_seconds) > v_rules.clip_max_seconds, true) then
      raise exception 'clip_too_long';
    end if;
  end if;

  perform private.assert_clip_room(p_category, v_me);
  insert into public.clips (category_id, author_id, title, path, file_version, youtube_id)
  values (p_category, v_me, v_title, case when v_youtube_id is null then p_path end, v_version, v_youtube_id)
  returning id into v_id;
  if private.nominations_left(p_category, v_me) > 0 then
    perform private.save_nomination(p_category, v_me, null, v_id);
  end if;
  return v_id;
end $$;
