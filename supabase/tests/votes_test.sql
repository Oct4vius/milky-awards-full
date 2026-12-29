begin;
select plan(36);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'luna');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000004', '1004', 'intruso');
insert into public.members (id, display_name, discord_username, user_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000001', true),
  ('b0000000-0000-0000-0000-000000000002', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000002', false),
  ('b0000000-0000-0000-0000-000000000003', 'Luna', 'luna', 'a0000000-0000-0000-0000-000000000003', false);
insert into public.members (id, display_name) values ('b0000000-0000-0000-0000-000000000005', 'Ana');
insert into public.editions (id, year, stage, categories_close_at, nominations_close_at) values
  ('c0000000-0000-0000-0000-000000000001', 2026, 'nominations', now(), now());
insert into public.categories (id, edition_id, title, title_key, description, kind, origin, status, position) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Tarde', 'tarde', 'Siempre', 'person', 'required', 'selected', 1),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Clip', 'clip', null, 'moment', 'required', 'selected', 2),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'Fuera', 'fuera', null, 'person', 'optional', 'discarded', null);
insert into public.clips (id, category_id, author_id, title, youtube_id, status) values
  ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Susto', 'dQw4w9WgXcQ', 'approved'),
  ('e0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'Caída', 'dQw4w9WgXcQ', 'approved');

-- Before the vote ----------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is_empty('select * from list_votes()', 'there is nothing to vote on yet');

select tests.act_as_owner();
-- Not in alphabetical order: Luna got here with more nominations than the others.
insert into public.finalists (id, category_id, person_id, clip_id) values
  ('f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', null),
  ('f0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', null),
  ('f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005', null),
  ('f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000002', null, 'e0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000002', null, 'e0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003', null);
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is_empty('select * from list_finalists()', 'nor are the finalists told early');
select throws_ok($$select cast_vote('f0000000-0000-0000-0000-000000000001')$$, 'P0001', 'wrong_stage', 'nor can they be voted');

select tests.act_as_owner();
update public.editions set stage = 'voting', voting_close_at = now() + interval '1 day';

-- What there is to choose --------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select title, description, kind, finalist_id from list_votes()',
  $$values ('Tarde', 'Siempre', 'person'::category_kind, null::uuid), ('Clip', null, 'moment', null)$$,
  'the categories in order, without a vote yet');
select results_eq('select name, mine from list_finalists()',
  $$values ('Ana', false), ('Fulano', true), ('Luna', false), ('Caída', false), ('Susto', true)$$,
  'the finalists by name, which does not tell who led, and which ones are theirs');
select is((select youtube_id from list_finalists() where name = 'Susto'), 'dQw4w9WgXcQ', 'with the clip to watch');
select results_eq('select done, total from my_progress()', 'values (0, 2)', 'nothing done');

-- Voting -------------------------------------------------------------------------------------
select lives_ok($$select cast_vote('f0000000-0000-0000-0000-000000000001')$$, 'votes');
select is((select finalist_id from list_votes() limit 1), 'f0000000-0000-0000-0000-000000000001'::uuid, 'and can see it');
select lives_ok($$select cast_vote('f0000000-0000-0000-0000-000000000003')$$, 'changes it');
select is((select finalist_id from list_votes() limit 1), 'f0000000-0000-0000-0000-000000000003'::uuid, 'the last one stands');
select lives_ok($$select cast_vote('f0000000-0000-0000-0000-000000000003')$$, 'the same again changes nothing');
select throws_ok($$select cast_vote('f0000000-0000-0000-0000-000000000002')$$, 'P0001', 'self_vote', 'never oneself');
select lives_ok($$select cast_vote('f0000000-0000-0000-0000-000000000004')$$, 'a clip of their own is fine');
select throws_ok($$select cast_vote('f0000000-0000-0000-0000-000000000006')$$, 'P0001', 'finalist_not_found', 'not in a category that is out');
select throws_ok($$select cast_vote(gen_random_uuid())$$, 'P0001', 'finalist_not_found', 'nor someone who is not a finalist');
select throws_ok($$select cast_vote(null)$$, 'P0001', 'finalist_not_found', 'nor nobody');
select results_eq('select done, total from my_progress()', 'values (2, 2)', 'all done');

-- Secret -------------------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is((select count(finalist_id) from list_votes()), 0::bigint, 'Luna does not see the votes of Fulano');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is((select count(finalist_id) from list_votes()), 0::bigint, 'nor does an admin');
select throws_ok('select * from votes', '42501', null, 'admins cannot read the table either');
select is(pg_get_function_result('public.list_finalists()'::regprocedure),
  'TABLE(id uuid, category_id uuid, name text, avatar_url text, path text, youtube_id text, mine boolean)',
  'the finalists come without counts nor authors');
select tests.act_as('a0000000-0000-0000-0000-000000000004');
select throws_ok('select * from list_votes()', 'P0001', 'not_a_member', 'strangers see no categories');
select throws_ok('select * from list_finalists()', 'P0001', 'not_a_member', 'nor finalists');
select throws_ok($$select cast_vote('f0000000-0000-0000-0000-000000000001')$$, 'P0001', 'not_a_member', 'nor vote');
select tests.act_as_anon();
select throws_ok('select * from list_votes()', '42501', null, 'signed-out visitors, even less');

-- One vote, whatever happens -----------------------------------------------------------------
select tests.act_as_owner();
select is((select count(*) from public.votes), 2::bigint, 'one vote per category');
select throws_ok($$insert into public.votes (category_id, member_id, finalist_id) values ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001')$$, '23505', null, 'the table allows no second one');
select throws_ok($$insert into public.votes (category_id, member_id, finalist_id) values ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004')$$, '23503', null, 'nor a finalist of another category');

-- Someone removed halfway --------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select admin_set_member_active('b0000000-0000-0000-0000-000000000005', false);
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select lives_ok($$select cast_vote('f0000000-0000-0000-0000-000000000003')$$, 'a finalist removed from the list still competes');
select is((select count(*) from list_finalists() where name = 'Ana'), 1::bigint, 'and is still shown');

-- Closed -------------------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select admin_set_deadline(null);
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select cast_vote('f0000000-0000-0000-0000-000000000001')$$, 'P0001', 'stage_closed', 'too late');
select is((select count(finalist_id) from list_votes()), 2::bigint, 'they can still see what they voted');
select tests.act_as_owner();
update public.editions set stage = 'finished';
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is((select count(finalist_id) from list_votes()), 2::bigint, 'also when the awards end');
select is_empty('select * from my_progress()', 'with nothing left to do');
select tests.act_as_owner();
insert into public.editions (year, categories_close_at) values (2027, now() + interval '1 day');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is_empty('select * from list_votes()', 'until the next ones start');

select * from finish();
rollback;
