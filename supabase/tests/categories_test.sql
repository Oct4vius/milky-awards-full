begin;
select plan(42);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'mengana');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000004', '1004', 'intruso');
insert into public.members (id, display_name, discord_username, user_id, discord_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000001', '1001', false),
  ('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000002', '1002', true),
  ('b0000000-0000-0000-0000-000000000003', 'Mengana', 'mengana', 'a0000000-0000-0000-0000-000000000003', '1003', false);
insert into public.editions (id, year, categories_close_at)
values ('e0000000-0000-0000-0000-000000000001', 2026, now() + interval '5 days');
insert into public.categories (id, edition_id, title, title_key, kind, origin, status) values
  ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'Mejor jugáda', private.title_key('Mejor jugáda'), 'moment', 'optional', 'approved'),
  ('c0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'El más dormilón', private.title_key('El más dormilón'), 'person', 'required', 'approved'),
  ('c0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 'Loquera', private.title_key('Loquera'), null, 'optional', 'rejected');

-- Rules
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select results_eq('select * from category_rules()', $$values (15, 3, 80, 300)$$, 'members can read the rules');

-- Suggesting ----------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select suggest_category('  MEJOR   jugada ', null)$$, 'P0001', 'duplicate_title', 'duplicates ignore case, accents and spacing');
select throws_ok($$select suggest_category('loquera', null)$$, 'P0001', 'already_rejected', 'a rejected idea says so');
select throws_ok($$select suggest_category('   ', null)$$, 'P0001', 'invalid_title', 'a blank title is refused');
select throws_ok($$select suggest_category(repeat('a', 81), null)$$, 'P0001', 'invalid_title', 'titles stop at 80 characters');
select throws_ok($$select suggest_category('Larga', repeat('a', 301))$$, 'P0001', 'invalid_description', 'descriptions stop at 300 characters');
select lives_ok($$select suggest_category(' Peor   excusa ', '  ')$$, 'a member suggests a category');
select lives_ok($$select suggest_category('Año del caño', 'sin ñ no es')$$, 'ñ is a letter of its own');
select lives_ok($$select suggest_category('Ano del cano', null)$$, 'so the same words with n are another category');

select results_eq(
  $$select title, description, status::text, suggested_by_me from list_categories() where title like 'Peor%'$$,
  $$values ('Peor excusa', null::text, 'suggested', true)$$, 'the author sees the pending suggestion, tidied up');

-- Supporting ----------------------------------------------------------------------
select is(set_category_support('c0000000-0000-0000-0000-000000000001', true), 1, 'first support');
select is(set_category_support('c0000000-0000-0000-0000-000000000001', true), 1, 'repeating it does not add');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is(set_category_support('c0000000-0000-0000-0000-000000000001', true), 2, 'another member adds up');
select is(set_category_support('c0000000-0000-0000-0000-000000000001', false), 1, 'support can be withdrawn');
select is(set_category_support('c0000000-0000-0000-0000-000000000001', false), 1, 'withdrawing twice changes nothing');
select results_eq(
  $$select supports, supported_by_me from list_categories() where id = 'c0000000-0000-0000-0000-000000000001'$$,
  $$values (1, false)$$, 'the list shows the total and my own choice');
select is_empty($$select id from list_categories() where title like 'Peor%'$$, 'pending suggestions are hidden from others');
select throws_ok($$select suggest_category('peor excusa', null)$$, 'P0001', 'already_suggested', 'so a repeated one says that it is waiting');
select is_empty($$select id from list_categories() where suggested_by_name is not null$$, 'members do not see who suggested');
select throws_ok($$select set_category_support('c0000000-0000-0000-0000-000000000002', true)$$, 'P0001', 'not_supportable', 'required ones need no support');
select throws_ok($$select set_category_support('c0000000-0000-0000-0000-000000000003', true)$$, 'P0001', 'not_supportable', 'rejected ones cannot be supported');
select throws_ok('select * from category_supports', '42501', null, 'nobody reads who supports what');
select throws_ok('select * from categories', '42501', null, 'categories are read through list_categories');
select throws_ok($$insert into category_supports values ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001')$$, '42501', null, 'no direct writes');

-- Members are not admins
select throws_ok($$select admin_review_category('c0000000-0000-0000-0000-000000000003', true, 'Loquera', 'person')$$, 'P0001', 'not_admin', 'members cannot review');
select throws_ok($$select admin_create_required('Nueva', null, 'person')$$, 'P0001', 'not_admin', 'members cannot add required ones');
select throws_ok($$select admin_delete_category('c0000000-0000-0000-0000-000000000001')$$, 'P0001', 'not_admin', 'members cannot delete');

-- Reviewing -----------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is((select suggested_by_name from list_categories() where title = 'Peor excusa'), 'Fulano', 'admins see every suggestion and its author');
select throws_ok($$select admin_review_category((select id from list_categories() where title = 'Peor excusa'), true, 'Peor excusa', null)$$, 'P0001', 'kind_required', 'approving needs a kind');
select throws_ok($$select admin_review_category((select id from list_categories() where title = 'Peor excusa'), true, 'mejor jugada', 'person')$$, 'P0001', 'duplicate_title', 'a corrected title cannot collide');
select lives_ok($$select admin_review_category((select id from list_categories() where title = 'Peor excusa'), true, 'La peor excusa', 'person')$$, 'an admin approves and fixes the title');
select lives_ok($$select admin_delete_category('c0000000-0000-0000-0000-000000000003')$$, 'an admin deletes a category');
select throws_ok($$select admin_delete_category('c0000000-0000-0000-0000-000000000003')$$, 'P0001', 'category_not_found', 'it is gone');
select lives_ok($$select admin_create_required('Obligatoria ' || n, null, 'person') from generate_series(2, 15) n$$, 'up to 15 required');
select throws_ok($$select admin_create_required('Una más', null, 'person')$$, 'P0001', 'too_many_required', 'the 16th is refused');
select admin_review_category((select id from list_categories() where title = 'Obligatoria 15'), false, null, null);
select lives_ok($$select admin_create_required('Una más', null, 'person')$$, 'rejecting a required one frees its place');
select throws_ok($$select admin_review_category((select id from list_categories() where title = 'Obligatoria 15'), true, 'Obligatoria 15', 'person')$$, 'P0001', 'too_many_required', 'and it cannot come back once taken');

-- After the deadline ----------------------------------------------------------------
select admin_set_deadline(null);
select lives_ok($$select admin_review_category((select id from list_categories() where title = 'Año del caño'), true, 'Año del caño', 'moment')$$, 'admins still review once closed');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select set_category_support('c0000000-0000-0000-0000-000000000001', false)$$, 'P0001', 'stage_closed', 'no changes of support once closed');
select throws_ok($$select suggest_category('Otra', null)$$, 'P0001', 'stage_closed', 'no suggestions once closed');

select tests.act_as_owner();
insert into public.editions (year, stage) values (2099, 'finished');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select isnt_empty('select id from list_categories()', 'the edition in progress goes before any finished one');
select tests.act_as('a0000000-0000-0000-0000-000000000004');
select throws_ok('select * from list_categories()', 'P0001', 'not_a_member', 'outsiders see nothing');

select tests.act_as_owner();
select * from finish();
rollback;
