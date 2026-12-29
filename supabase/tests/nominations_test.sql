begin;
select plan(51);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'luna');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000004', '1004', 'intruso');
insert into public.members (id, display_name, discord_username, user_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000001', true),
  ('b0000000-0000-0000-0000-000000000002', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000002', false),
  ('b0000000-0000-0000-0000-000000000003', 'Luna', 'luna', 'a0000000-0000-0000-0000-000000000003', false),
  ('b0000000-0000-0000-0000-000000000005', 'Primo Juan', null, null, false);
insert into public.editions (id, year, stage, categories_close_at) values
  ('c0000000-0000-0000-0000-000000000000', 2025, 'finished', now()),
  ('c0000000-0000-0000-0000-000000000001', 2026, 'categories', now() + interval '1 day');
insert into public.categories (id, edition_id, title, title_key, description, kind, origin, status, position) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Peor excusa', 'peor excusa', 'La más floja', 'person', 'optional', 'selected', 1),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Grito', 'grito', null, 'moment', 'optional', 'selected', 2),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'Fuera', 'fuera', null, 'person', 'optional', 'discarded', null),
  ('d0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000000', 'Vieja', 'vieja', null, 'person', 'optional', 'selected', 1);

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003')$$, 'P0001', 'wrong_stage', 'not before its stage');
select is_empty('select * from my_progress()', 'no progress in a stage without steps');
select tests.act_as_owner();
update public.editions set stage = 'nominations', nominations_close_at = now() + interval '1 day' where year = 2026;

-- Nominating people -------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select done, total from my_progress()', 'values (0, 2)', 'everything is left');
select lives_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003')$$, 'nominates Luna');
select lives_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005')$$, 'and someone without an account');
select results_eq(
  'select category_id, title, description, kind, chosen_ids, chosen_names, gone_names from list_nominations()',
  $$values
    ('d0000000-0000-0000-0000-000000000001'::uuid, 'Peor excusa', 'La más floja', 'person'::category_kind,
      '{b0000000-0000-0000-0000-000000000003,b0000000-0000-0000-0000-000000000005}'::uuid[], '{Luna,Primo Juan}'::text[], '{}'::text[]),
    ('d0000000-0000-0000-0000-000000000002'::uuid, 'Grito', null, 'moment'::category_kind, '{}', '{}', '{}')$$,
  'reads the categories in order, with their own choices');
select results_eq('select done, total from my_progress()', 'values (1, 2)', 'one done');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002')$$, 'P0001', 'self_nomination', 'never oneself');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', gen_random_uuid())$$, 'P0001', 'person_not_found', 'only people in the list');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003')$$, 'P0001', 'wrong_kind', 'no people in a category of moments');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003')$$, 'P0001', 'category_not_found', 'nor in one that did not make it');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000003')$$, 'P0001', 'category_not_found', 'nor in another edition');

-- Someone who is missing ----------------------------------------------------------------
select isnt(nominate_new_person('d0000000-0000-0000-0000-000000000001', ' Vecina '), null, 'adds someone and nominates them');
select is(
  (select chosen_names from list_nominations() limit 1), '{Luna,Primo Juan,Vecina}'::text[], 'in one step');
select throws_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000001', 'LUNA')$$, 'P0001', 'person_exists', 'not twice');
select throws_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000002', 'Fantasma')$$, 'P0001', 'wrong_kind', 'not in a category of moments');
select is((select count(*) from members where display_name = 'Fantasma'), 0::bigint, 'and nobody is left behind');
select throws_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000001', 'Fulano')$$, 'P0001', 'person_exists', 'nor oneself through the back door');

-- Up to four ------------------------------------------------------------------------------
select lives_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000001', 'Cuarto')$$, 'a fourth one');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001')$$, 'P0001', 'too_many_nominations', 'not a fifth');
select throws_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000001', 'Quinto')$$, 'P0001', 'too_many_nominations', 'not even someone new');
select is((select count(*) from members where display_name = 'Quinto'), 0::bigint, 'who is not left behind');
select lives_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003')$$, 'choosing the same one again changes nothing');
select lives_ok($$select remove_nomination('d0000000-0000-0000-0000-000000000001', (select id from members where display_name = 'Cuarto'))$$, 'takes one back');
select is((select chosen_names from list_nominations() limit 1), '{Luna,Primo Juan,Vecina}'::text[], 'and only that one');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002')$$, 'P0001', 'self_nomination', 'still never oneself');

-- Secret --------------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is((select count(*) from list_nominations() where chosen_ids <> '{}'), 0::bigint, 'Luna does not see what Fulano chose');
select lives_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002')$$, 'Luna nominates Fulano');
select throws_ok('select * from nominations', '42501', null, 'members cannot read the table');
select throws_ok('select * from clips', '42501', null, 'nor the clips');
select lives_ok($$select remove_nomination('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005')$$, 'Luna can only take back her own');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok('select * from nominations', '42501', null, 'admins cannot either');
select throws_ok('select * from clips', '42501', null, 'neither one');
select throws_ok($$delete from nominations$$, '42501', null, 'nor write it');
select is((select count(*) from list_nominations() where chosen_ids <> '{}'), 0::bigint, 'an admin sees only their own');
select is(pg_get_function_result('public.list_nominations()'::regprocedure),
  'TABLE(category_id uuid, title text, description text, kind category_kind, chosen_ids uuid[], chosen_names text[], gone_names text[])',
  'no authors and no counts');

-- Removed people ------------------------------------------------------------------------
select admin_set_member_active((select id from members where display_name = 'Vecina'), false);
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select chosen_names, gone_names from list_nominations() limit 1', $$values ('{Luna,Primo Juan}'::text[], '{Vecina}'::text[])$$, 'whoever chose them is told');
select results_eq('select done, total from my_progress()', 'values (1, 2)', 'and the others still count');
select remove_nomination('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003');
select remove_nomination('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005');
select results_eq('select done, total from my_progress()', 'values (0, 2)', 'a removed person alone does not count as done');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', (select id from members where display_name = 'Vecina'))$$, 'P0001', 'person_not_found', 'nobody can choose them now');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select admin_set_member_active((select id from members where display_name = 'Vecina'), true);
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select chosen_names, gone_names from list_nominations() limit 1', $$values ('{Vecina}'::text[], '{}'::text[])$$, 'back in the list, back in the choice');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select admin_set_member_active((select id from members where display_name = 'Vecina'), false);
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005');
select results_eq('select chosen_names, gone_names from list_nominations() limit 1', $$values ('{Primo Juan}'::text[], '{}'::text[])$$, 'choosing again closes the matter');

-- Who and when ---------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000004');
select throws_ok('select * from list_nominations()', 'P0001', 'not_a_member', 'strangers see nothing');
select throws_ok('select * from my_progress()', 'P0001', 'not_a_member', 'at all');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003')$$, 'P0001', 'not_a_member', 'and nominate nobody');

select tests.act_as_owner();
select is((select count(*) from public.nominations where member_id = 'b0000000-0000-0000-0000-000000000002'), 1::bigint, 'nothing else is kept');
select throws_ok($$insert into public.nominations (category_id, member_id, person_id) values ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000005')$$, '23505', null, 'nobody counts twice for the same member');
update public.editions set nominations_close_at = now() - interval '1 second' where year = 2026;
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select nominate_person('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003')$$, 'P0001', 'stage_closed', 'not after closing');
select throws_ok($$select nominate_new_person('d0000000-0000-0000-0000-000000000001', 'Tarde')$$, 'P0001', 'stage_closed', 'not someone new either');
select throws_ok($$select remove_nomination('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005')$$, 'P0001', 'stage_closed', 'nor take anyone back');
select results_eq('select * from nomination_rules()', $$values (4, 2, '{video/mp4,video/webm}'::text[], 20971520, 45, 3, 80, 5, 4)$$, 'the numbers of the design');

select * from finish();
rollback;
