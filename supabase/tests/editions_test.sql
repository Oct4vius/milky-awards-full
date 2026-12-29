begin;
select plan(23);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'jefa');
insert into public.members (display_name, discord_username, user_id, discord_id, is_admin) values
  ('Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000001', '1001', false),
  ('La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000002', '1002', true);
insert into public.editions (year, stage) values (extract(year from now())::int - 1, 'finished');

select throws_ok($$select private.require_open_stage('categories')$$, 'P0001', 'no_edition', 'nothing is open without an active edition');

select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select admin_create_edition(extract(year from now())::int, now() + interval '5 days')$$, 'P0001', 'not_admin', 'members cannot create editions');
select throws_ok($$select admin_set_deadline(now() + interval '5 days')$$, 'P0001', 'not_admin', 'members cannot move deadlines');
select throws_ok($$insert into editions (year) values (2030)$$, '42501', null, 'no direct inserts');
select throws_ok($$update editions set stage = 'gala'$$, '42501', null, 'no direct updates');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_set_deadline(now() + interval '1 day')$$, 'P0001', 'no_edition', 'no deadline without an edition');
select throws_ok($$select admin_create_edition(27, now() + interval '5 days')$$, 'P0001', 'invalid_year', 'a two-digit year is refused');
select throws_ok($$select admin_create_edition(null, now() + interval '5 days')$$, 'P0001', 'invalid_year', 'a year is required');
select throws_ok($$select admin_create_edition(extract(year from now())::int + 2, now() + interval '5 days')$$, 'P0001', 'invalid_year', 'a far year is a typo');
select throws_ok($$select admin_create_edition(extract(year from now())::int, now() - interval '1 minute')$$, 'P0001', 'deadline_in_past', 'an edition cannot start closed');
select throws_ok($$select admin_create_edition(extract(year from now())::int - 1, now() + interval '5 days')$$, 'P0001', 'year_taken', 'one edition per year');
select isnt(admin_create_edition(extract(year from now())::int, now() + interval '5 days'), null, 'an admin creates the edition');
select throws_ok($$select admin_create_edition(extract(year from now())::int + 1, now() + interval '5 days')$$, 'P0001', 'edition_in_progress', 'one active edition at a time');
select throws_ok($$select admin_set_deadline(now() - interval '1 minute')$$, 'P0001', 'deadline_in_past', 'deadlines must be ahead');

select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is((select stage::text from editions where year = 2026), 'categories', 'members read the current stage');

select tests.act_as_owner();
select lives_ok($$select private.require_open_stage('categories')$$, 'the first stage starts open');
select throws_ok($$select private.require_open_stage('voting')$$, 'P0001', 'wrong_stage', 'other stages stay shut');
update public.editions set categories_close_at = now() where year = 2026;
select throws_ok($$select private.require_open_stage('categories')$$, 'P0001', 'stage_closed', 'it closes exactly on time');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select lives_ok($$select admin_set_deadline(now() + interval '2 days')$$, 'an admin extends the deadline');
select tests.act_as_owner();
select lives_ok($$select private.require_open_stage('categories')$$, 'extending reopens the stage');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select admin_set_deadline(null);
select tests.act_as_owner();
select throws_ok($$select private.require_open_stage('categories')$$, 'P0001', 'stage_closed', 'an admin closes it right now');
update public.editions set stage = 'gala' where year = 2026;
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_set_deadline(now() + interval '1 day')$$, 'P0001', 'wrong_stage', 'the gala has no deadline');

select tests.act_as_anon();
select throws_ok('select * from editions', '42501', null, 'anon reads nothing');

select tests.act_as_owner();
select * from finish();
rollback;
