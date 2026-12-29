begin;
select plan(11);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'intruso');
insert into public.members (id, display_name, discord_username, user_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000001', true),
  ('b0000000-0000-0000-0000-000000000002', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000002', false);
insert into public.editions (id, year, stage) values
  ('c0000000-0000-0000-0000-000000000001', 2025, 'finished'),
  ('c0000000-0000-0000-0000-000000000002', 2026, 'gala');
insert into public.categories (id, edition_id, title, title_key, kind, origin, status, position, revealed_at) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Clip viejo', 'clip viejo', 'moment', 'required', 'selected', 1, now()),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'Empate', 'empate', 'person', 'required', 'selected', 1, null),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', 'Desierta', 'desierta', 'person', 'required', 'selected', 2, null),
  ('d0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000002', 'Fuera', 'fuera', 'person', 'optional', 'discarded', null, null);
insert into public.clips (id, category_id, author_id, title, path, file_version, status) values
  ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Susto', 'viejo.mp4', 'v1', 'approved');
insert into public.finalists (id, category_id, person_id, clip_id) values
  ('f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', null, 'e0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', null),
  ('f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', null),
  ('f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', null);
insert into public.winners values ('d0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001');
insert into public.votes (category_id, member_id, finalist_id) values
  ('d0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002'),
  ('d0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003');

select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok('select * from list_winners()', 'P0001', 'not_a_member', 'only for the group');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select year, title, kind, name, path from list_winners()',
  $$values (2025, 'Clip viejo', 'moment'::category_kind, 'Susto', 'viejo.mp4')$$, 'the winners of finished years');
select ok(private.can_watch_clip('viejo.mp4', 'v1'), 'and their clips can still be watched');

-- While the gala goes on -------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select admin_start_gala();
select reveal_winner('d0000000-0000-0000-0000-000000000002');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is((select count(*) from list_winners() where year = 2026), 0::bigint, 'no spoilers: the stream has a delay');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is((select count(*) from list_winners() where year = 2026), 0::bigint, 'the same for an admin');
select reveal_winner('d0000000-0000-0000-0000-000000000003');
select lives_ok('select admin_finish_gala()', 'the gala ends');

-- After it ---------------------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select year, title, name from list_winners()',
  $$values (2026, 'Empate', 'Fulano'), (2026, 'Empate', 'La Jefa'), (2026, 'Desierta', null), (2025, 'Clip viejo', 'Susto')$$,
  'everyone sees them: latest year first, in the order of the gala, both of a tie and the one that nobody won');
select throws_ok('select * from winners', '42501', null, 'the table is still closed');
select throws_ok($$select reveal_winner('d0000000-0000-0000-0000-000000000002')$$, 'P0001', 'not_admin', 'nobody else reveals');
select is(pg_get_function_result('public.list_winners()'::regprocedure),
  'TABLE(year integer, category_id uuid, title text, kind category_kind, name text, avatar_url text, path text, youtube_id text)',
  'and nothing about how many votes');
select tests.act_as_anon();
select throws_ok('select * from list_winners()', '42501', null, 'nor without signing in');

select * from finish();
rollback;
