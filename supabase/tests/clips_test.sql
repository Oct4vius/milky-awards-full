begin;
select plan(83);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'luna');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000004', '1004', 'intruso');
insert into public.members (id, display_name, discord_username, user_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000001', true),
  ('b0000000-0000-0000-0000-000000000002', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000002', false),
  ('b0000000-0000-0000-0000-000000000003', 'Luna', 'luna', 'a0000000-0000-0000-0000-000000000003', false);
insert into public.editions (id, year, stage, categories_close_at, nominations_close_at) values
  ('c0000000-0000-0000-0000-000000000001', 2026, 'nominations', now(), now() + interval '1 day');
insert into public.categories (id, edition_id, title, title_key, kind, origin, status, position) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Peor excusa', 'peor excusa', 'person', 'optional', 'selected', 1),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Grito', 'grito', 'moment', 'optional', 'selected', 2),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'Robo', 'robo', 'moment', 'optional', 'selected', 3);

-- What the storage service does when a file arrives, as whoever is calling.
create function tests.upload(p_path text) returns void language sql as $$
  insert into storage.objects (bucket_id, name, version) values ('clips', p_path, gen_random_uuid()::text)
$$;
-- A permission to upload that was asked for in time outlives the rules: storage replaces the file by itself.
create function tests.swap(p_path text) returns void language sql security definer as $$
  update storage.objects set version = gen_random_uuid()::text where bucket_id = 'clips' and name = p_path
$$;
create function tests.remove(p_path text) returns bigint language plpgsql as $$
declare v_count bigint;
begin
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where bucket_id = 'clips' and name = p_path;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
create function tests.sees(p_path text) returns boolean language sql as $$
  select exists (select 1 from storage.objects where bucket_id = 'clips' and name = p_path)
$$;
create temp table paths (name text primary key, path text);
grant all on paths to authenticated;
create function tests.path(p_name text) returns text language sql as $$ select path from paths where name = p_name $$;
grant execute on all functions in schema tests to authenticated;

-- YouTube links ----------------------------------------------------------------------
select is(private.youtube_id(url), 'dQw4w9WgXcQ', url) from (values
  ('https://youtu.be/dQw4w9WgXcQ?si=x'),
  ('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10'),
  ('https://m.youtube.com/watch?app=x&v=dQw4w9WgXcQ'),
  ('https://youtube.com/shorts/dQw4w9WgXcQ'),
  (' youtube.com/watch?v=dQw4w9WgXcQ ')) links (url);
select is(private.youtube_id(url), null, 'not ' || url) from (values
  ('https://vimeo.com/1'),
  ('https://youtube.com.malo.com/watch?v=dQw4w9WgXcQ'),
  ('https://malo.com/youtu.be/dQw4w9WgXcQ'),
  ('https://youtu.be/dQw4w9WgXcQQQ'),
  ('javascript:alert(1)')) links (url);

-- Sending a link -----------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000002', 'Susto', null, null, 'https://vimeo.com/1')$$, 'P0001', 'invalid_link', 'only YouTube');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000002', 'Su', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$, 'P0001', 'invalid_clip_title', 'a title is needed');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000001', 'Susto', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$, 'P0001', 'wrong_kind', 'no clips in a category of people');
select lives_ok($$select submit_clip('d0000000-0000-0000-0000-000000000002', ' El  susto ', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$, 'sends a link');
select results_eq(
  $$select title, path, youtube_id, status, mine from list_clips('d0000000-0000-0000-0000-000000000002')$$,
  $$values ('El susto', null::text, 'dQw4w9WgXcQ', 'pending'::clip_status, true)$$, 'and sees it waiting');
select results_eq($$select chosen_names, gone_names from list_nominations() where title = 'Grito'$$, $$values ('{El susto}'::text[], '{}'::text[])$$, 'it is one of their nominations');
select results_eq('select done from my_progress()', 'values (1)', 'and counts as done');

-- Uploading a file -----------------------------------------------------------------------
select throws_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000001')$$, 'P0001', 'wrong_kind', 'nothing to upload in a category of people');
select lives_ok($$insert into paths select 'first', prepare_clip_upload('d0000000-0000-0000-0000-000000000003')$$, 'reserves a path');
select matches(tests.path('first'), '^[0-9a-f-]{36}$', 'that says nothing about who or where');
select throws_ok($$select tests.upload('mio.mp4')$$, '42501', null, 'cannot upload to a path of their choice');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Robo', tests.path('first'), 10, null)$$, 'P0001', 'clip_missing', 'nothing uploaded yet');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok($$select tests.upload(tests.path('first'))$$, '42501', null, 'nobody else can use that path');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select lives_ok($$select tests.upload(tests.path('first'))$$, 'uploads');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000002', 'Robo', tests.path('first'), 10, null)$$, 'P0001', 'clip_missing', 'the path is only for its category');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Robo', tests.path('first'), 46, null)$$, 'P0001', 'clip_too_long', '46 seconds');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Robo', tests.path('first'), null, null)$$, 'P0001', 'clip_too_long', 'or who knows how many');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Robo', null, null, null)$$, 'P0001', 'clip_missing', 'neither file nor link');
select lives_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Robo', tests.path('first'), 45.4, null)$$, 'cameras do not cut at 45 exactly');

-- Before the review ------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is_empty($$select * from list_clips('d0000000-0000-0000-0000-000000000003')$$, 'others do not see it');
select is(tests.sees(tests.path('first')), false, 'nor its file');
select tests.act_as('a0000000-0000-0000-0000-000000000004');
select throws_ok($$select * from list_clips('d0000000-0000-0000-0000-000000000003')$$, 'P0001', 'not_a_member', 'strangers less');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select results_eq('select category_title, title, status, author_name from admin_list_clips()',
  $$values ('Grito', 'El susto', 'pending'::clip_status, 'Fulano'), ('Robo', 'Robo', 'pending', 'Fulano')$$, 'admins see them, and who sent them');
select is(tests.sees(tests.path('first')), true, 'and can watch the file');
select is(tests.remove(tests.path('first')), 0::bigint, 'nobody deletes a file in use');

-- Several clips, one nomination ----------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
insert into paths select 'second', prepare_clip_upload('d0000000-0000-0000-0000-000000000003');
select tests.upload(tests.path('second'));
select lives_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Robo mejor', tests.path('second'), 10, null)$$, 'sends another');
select results_eq($$select title from list_clips('d0000000-0000-0000-0000-000000000003') order by title$$, $$values ('Robo'), ('Robo mejor')$$, 'next to the first');
select results_eq($$select chosen_names from list_nominations() where title = 'Robo'$$, $$values ('{Robo,Robo mejor}'::text[])$$, 'both nominated');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok($$select admin_review_clip((select id from admin_list_clips() where title = 'Robo'), false)$$, 'an admin rejects the first');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq($$select title, status from list_clips('d0000000-0000-0000-0000-000000000003') order by title$$, $$values ('Robo', 'rejected'::clip_status), ('Robo mejor', 'pending')$$, 'its author can tell');
select results_eq($$select chosen_names, gone_names from list_nominations() where title = 'Robo'$$, $$values ('{Robo mejor}'::text[], '{Robo}'::text[])$$, 'and their nomination no longer counts');
select is_empty('select * from my_unused_uploads()', 'the old file is left alone for an hour');
select tests.act_as_owner();
update public.clip_uploads set created_at = now() - interval '2 hours';
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select * from my_unused_uploads()', $$select tests.path('first')$$, 'then it can go');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is_empty('select * from my_unused_uploads()', 'nobody is told about the files of others');
select is(tests.remove(tests.path('first')), 0::bigint, 'nor can delete them: storage would say whose they were');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is(tests.remove(tests.path('first')), 1::bigint, 'its author deletes it');

-- Review -------------------------------------------------------------------------------------
select throws_ok($$select admin_list_clips()$$, 'P0001', 'not_admin', 'only admins');
select throws_ok($$select admin_review_clip(gen_random_uuid(), true)$$, 'P0001', 'not_admin', 'review');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok($$select nominate_clip('d0000000-0000-0000-0000-000000000003', gen_random_uuid())$$, 'P0001', 'clip_not_found', 'cannot nominate what they cannot see');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select nominate_clip('d0000000-0000-0000-0000-000000000003', (select id from admin_list_clips() where title = 'Robo mejor'))$$, 'P0001', 'clip_not_found', 'not even an admin, until it is approved');
select throws_ok($$select admin_review_clip(gen_random_uuid(), true)$$, 'P0001', 'clip_not_found', 'an unknown clip');
select lives_ok($$select admin_review_clip((select id from admin_list_clips() where title = 'Robo mejor'), true)$$, 'approves');

select tests.act_as('a0000000-0000-0000-0000-000000000003');
select results_eq($$select title, mine from list_clips('d0000000-0000-0000-0000-000000000003')$$, $$values ('Robo mejor', false)$$, 'now everyone sees it');
select is(pg_get_function_result('public.list_clips(uuid)'::regprocedure),
  'TABLE(id uuid, title text, path text, youtube_id text, status clip_status, mine boolean)', 'but not who sent it');
select is(tests.sees(tests.path('second')), true, 'and can watch it');
select lives_ok($$select nominate_clip('d0000000-0000-0000-0000-000000000003', (select id from list_clips('d0000000-0000-0000-0000-000000000003')))$$, 'Luna nominates it');
select throws_ok($$select nominate_clip('d0000000-0000-0000-0000-000000000002', (select id from list_clips('d0000000-0000-0000-0000-000000000003')))$$, 'P0001', 'clip_not_found', 'only in its category');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select nominate_clip('d0000000-0000-0000-0000-000000000002', (select id from list_clips('d0000000-0000-0000-0000-000000000002')))$$, 'P0001', 'clip_not_found', 'nobody chooses a clip that waits, not even its author');
select lives_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Otro ' || n, null, null, 'https://youtu.be/dQw4w9WgXcQ') from generate_series(1, 4) n$$, 'but its author can send more, up to five');
select results_eq($$select chosen_names from list_nominations() where title = 'Robo'$$, $$values ('{Robo mejor,Otro 1,Otro 2,Otro 3}'::text[])$$, 'the last one is sent, but there was no room to nominate it');
select throws_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Otro 5', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$, 'P0001', 'too_many_clips', 'not a sixth');
select throws_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000003')$$, 'P0001', 'too_many_clips', 'and it says so before uploading');
select lives_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000002')$$, 'each category has its own five');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select lives_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000003')$$, 'and each person');

-- A file swapped after it was sent ---------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000003');
insert into paths select 'swapped', prepare_clip_upload('d0000000-0000-0000-0000-000000000002');
select tests.upload(tests.path('swapped'));
select submit_clip('d0000000-0000-0000-0000-000000000002', 'Cambiazo', tests.path('swapped'), 10, null);
select is(tests.sees(tests.path('swapped')), true, 'its author can watch what they sent');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select admin_review_clip((select id from admin_list_clips() where title = 'Cambiazo'), true);
select is(tests.sees(tests.path('swapped')), true, 'and so can an admin');
select tests.swap(tests.path('swapped'));
select is(tests.sees(tests.path('swapped')), false, 'nobody shows another file in its place: not an admin, who presents the gala');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is(tests.sees(tests.path('swapped')), false, 'nor a member');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is(tests.sees(tests.path('swapped')), false, 'nor its author');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select admin_review_clip((select id from admin_list_clips() where title = 'Cambiazo'), false);
select is(tests.sees(tests.path('swapped')), true, 'once rejected, an admin reaches the file');
select is(tests.remove(tests.path('swapped')), 1::bigint, 'to delete it');

-- Rejecting, also after closing and after approving ---------------------------------------------
select tests.act_as_owner();
update public.editions set nominations_close_at = now() - interval '1 second';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok($$select admin_review_clip((select id from admin_list_clips() where title = 'Robo mejor'), false)$$, 'an admin changes their mind');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select results_eq($$select chosen_names, gone_names from list_nominations() where title = 'Robo'$$, $$values ('{}'::text[], '{Robo mejor}'::text[])$$, 'whoever chose it is told');
select is(tests.sees(tests.path('second')), false, 'and cannot watch it');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select tests.upload(tests.path('first'))$$, '42501', null, 'nobody uploads after closing');
select throws_ok($$select prepare_clip_upload('d0000000-0000-0000-0000-000000000003')$$, 'P0001', 'stage_closed', 'nor prepares it');
select throws_ok($$select nominate_clip('d0000000-0000-0000-0000-000000000003', gen_random_uuid())$$, 'P0001', 'stage_closed', 'nor nominates');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is(tests.remove(tests.path('second')), 1::bigint, 'an admin frees the space of a rejected clip');

select tests.act_as_owner();
update public.editions set nominations_close_at = now() + interval '1 day';
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select lives_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'Tercero', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$, 'a rejected clip leaves room for another');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select lives_ok($$select submit_clip('d0000000-0000-0000-0000-000000000003', 'De Luna', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$, 'whose choice was rejected sends one');
select results_eq($$select chosen_names, gone_names from list_nominations() where title = 'Robo'$$, $$values ('{De Luna}'::text[], '{}'::text[])$$, 'and that is their choice now');

select tests.act_as_owner();
update public.editions set stage = 'voting', voting_close_at = now() + interval '1 day';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select admin_review_clip((select id from admin_list_clips() where title = 'Tercero'), true)$$, 'P0001', 'wrong_stage', 'too late to review');

select tests.act_as_owner();
select is((select public::text || file_size_limit || allowed_mime_types::text from storage.buckets where id = 'clips'), 'false20971520{video/mp4,video/webm}', 'the space is private, with the limits of the design');

select * from finish();
rollback;
