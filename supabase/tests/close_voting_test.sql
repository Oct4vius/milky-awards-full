begin;
select plan(16);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'fulano');
insert into public.members (id, display_name, discord_username, user_id, discord_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000001', '1001', true),
  ('b0000000-0000-0000-0000-000000000002', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000002', '1002', false),
  ('b0000000-0000-0000-0000-000000000003', 'Nunca Entró', 'nunca', null, null, false);
insert into public.members (id, display_name) values
  ('b0000000-0000-0000-0000-000000000004', 'Ana'), ('b0000000-0000-0000-0000-000000000005', 'Beto');
insert into public.editions (id, year, stage, voting_close_at) values
  ('c0000000-0000-0000-0000-000000000001', 2026, 'voting', now() + interval '1 day');
insert into public.categories (id, edition_id, title, title_key, kind, origin, status, position)
select ('d0000000-0000-0000-0000-00000000000' || n)::uuid, 'c0000000-0000-0000-0000-000000000001', 'Cat ' || n, 'cat ' || n, 'person', 'required', 'selected', n
  from generate_series(1, 2) n;
insert into public.finalists (id, category_id, person_id)
select ('f0000000-0000-0000-0000-0000000000' || c || p)::uuid, ('d0000000-0000-0000-0000-00000000000' || c)::uuid, ('b0000000-0000-0000-0000-00000000000' || p)::uuid
  from generate_series(1, 2) c, generate_series(4, 5) p;

-- While it is open -----------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok('select * from admin_voting_status()', 'P0001', 'not_admin', 'members cannot look');
select throws_ok('select admin_close_voting()', 'P0001', 'not_admin', 'nor close');
select cast_vote('f0000000-0000-0000-0000-000000000014');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select results_eq('select * from admin_voting_status()', 'values (0, 3)', 'half done is not finished; only those with an account can vote');
select cast_vote('f0000000-0000-0000-0000-000000000014');
select cast_vote('f0000000-0000-0000-0000-000000000025');
select results_eq('select * from admin_voting_status()', 'values (1, 3)', 'one finished');
select is(pg_get_function_result('public.admin_voting_status()'::regprocedure),
  'TABLE(finished integer, voters integer)', 'and nothing about who, nor for whom');
select admin_set_member_active('b0000000-0000-0000-0000-000000000003', false);
select results_eq('select * from admin_voting_status()', 'values (1, 2)', 'someone who never signed in and was removed is not waited for');
-- Otherwise, removing people one by one would tell who has finished.
select admin_set_member_active('b0000000-0000-0000-0000-000000000002', false);
select results_eq('select * from admin_voting_status()', 'values (1, 2)', 'removing someone who could vote changes nothing');
select admin_set_member_active('b0000000-0000-0000-0000-000000000002', true);
select results_eq('select * from admin_voting_status()', 'values (1, 2)', 'nor does letting them back in');
select throws_ok('select admin_close_voting()', 'P0001', 'stage_still_open', 'not while people vote');

-- On to the gala -------------------------------------------------------------------------------
select admin_set_deadline(null);
select lives_ok('select admin_close_voting()', 'moves on, even if someone did not vote');
select is((select stage::text from editions), 'gala', 'to the gala');
select throws_ok('select admin_close_voting()', 'P0001', 'wrong_stage', 'once');
select throws_ok('select * from admin_voting_status()', 'P0001', 'wrong_stage', 'and that is it');
select throws_ok('select admin_set_deadline(null)', 'P0001', 'wrong_stage', 'the gala has no deadline');
select throws_ok($$select cast_vote('f0000000-0000-0000-0000-000000000014')$$, 'P0001', 'wrong_stage', 'nobody votes any more');
select is((select count(finalist_id) from list_votes()), 2::bigint, 'and everyone still sees their own');

select * from finish();
rollback;
