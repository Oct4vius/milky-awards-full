begin;
select plan(8);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'intruso');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'sacado');
insert into public.members (display_name, discord_username, user_id, discord_id, is_admin, active) values
  ('Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000001', '1001', true, true),
  ('Sacado', 'sacado', 'a0000000-0000-0000-0000-000000000003', '1003', false, false);
insert into storage.buckets (id, name, public) values ('otro', 'otro', false);
insert into storage.objects (bucket_id, name) values ('stage-videos', 'prueba.mp4'), ('otro', 'prueba.mp4');

select is((select public from storage.buckets where id = 'stage-videos'), false, 'the videos are private');

select tests.act_as('a0000000-0000-0000-0000-000000000001');
select isnt_empty($$select id from storage.objects where bucket_id = 'stage-videos' and name = 'prueba.mp4'$$, 'members watch the videos');
select is_empty($$select id from storage.objects where bucket_id = 'otro'$$, 'and nothing else that is stored');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('stage-videos', 'x.mp4')$$, '42501', null, 'nobody uploads from the web, not even admins');
update storage.objects set name = 'x.mp4' where bucket_id = 'stage-videos';
select isnt_empty($$select id from storage.objects where name = 'prueba.mp4'$$, 'nor replaces them');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is_empty('select id from storage.objects', 'people without an invite see none');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is_empty('select id from storage.objects', 'nor does someone removed from the list');
select tests.act_as_anon();
select is_empty('select id from storage.objects', 'nor do signed-out visitors');

select tests.act_as_owner();
select * from finish();
rollback;
