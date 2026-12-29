-- What one member can leave behind, whatever they send to the API.
begin;
select plan(13);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'luna');
insert into public.members (id, display_name, discord_username, user_id) values
  ('b0000000-0000-0000-0000-000000000001', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000002', 'Luna', 'luna', 'a0000000-0000-0000-0000-000000000002');
insert into public.editions (id, year, stage, nominations_close_at) values
  ('c0000000-0000-0000-0000-000000000001', 2026, 'nominations', now() + interval '1 day');
insert into public.categories (id, edition_id, title, title_key, kind, origin, status, position) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Peor excusa', 'peor excusa', 'person', 'optional', 'selected', 1),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Grito', 'grito', 'moment', 'optional', 'selected', 2);

-- Files --------------------------------------------------------------------------------------
create function tests.upload_some(p_count integer) returns void language plpgsql as $$
declare v_path text;
begin
  for n in 1..p_count loop
    v_path := public.prepare_clip_upload('d0000000-0000-0000-0000-000000000002');
    insert into storage.objects (bucket_id, name, version) values ('clips', v_path, 'v1');
  end loop;
end $$;
-- A reserved place with no file yet.
create function tests.empty_path() returns text language sql security definer as $$
  select u.path from public.clip_uploads u
   where u.member_id = 'b0000000-0000-0000-0000-000000000001'
     and not exists (select 1 from storage.objects o where o.bucket_id = 'clips' and o.name = u.path)
$$;
create function tests.add_people(p_count integer) returns void language plpgsql as $$
begin
  for n in 1..p_count loop
    perform public.remove_nomination('d0000000-0000-0000-0000-000000000001',
      public.nominate_new_person('d0000000-0000-0000-0000-000000000001', 'Inventado ' || n));
  end loop;
end $$;
grant execute on all functions in schema tests to authenticated;

select tests.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok('select tests.upload_some(9)', 'nine files');
select lives_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000002')$$, 'and a place for the tenth');
select throws_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000002')$$, 'P0001', 'too_many_files', 'not one more, although no clip was sent');
select lives_ok($$select submit_clip('d0000000-0000-0000-0000-000000000002', 'Enlace', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$, 'links take no space');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select lives_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000002')$$, 'each person has their own');

select tests.act_as_owner();
update public.clip_uploads set created_at = now() - interval '2 hours';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok(
  $$insert into storage.objects (bucket_id, name, version) values ('clips', tests.empty_path(), 'v1')$$,
  '42501', null, 'a place not used in an hour is lost');
select throws_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000002')$$, 'P0001', 'too_many_files', 'but counts for as long as storage could still take a file there');
select tests.act_as_owner();
update public.clip_uploads set created_at = now() - interval '4 hours';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok('select tests.upload_some(1)', 'then it is free again');
select throws_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000002')$$, 'P0001', 'too_many_files', 'files count for as long as they are there');

-- People ---------------------------------------------------------------------------------------
select lives_ok('select tests.add_people(10)', 'ten people who were missing');
select throws_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000001', 'Otro más')$$, 'P0001', 'too_many_new_people', 'not eleven, even without nominating them');
select is((select count(*) from members where display_name = 'Otro más'), 0::bigint, 'who is not left behind');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select lives_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000001', 'Otro más')$$, 'each person has their own');

select tests.act_as_owner();
select * from finish();
rollback;
