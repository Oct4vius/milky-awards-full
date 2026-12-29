begin;
select plan(16);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'fulano');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'otra');
insert into public.members (id, display_name, discord_username, user_id, discord_id, is_admin, is_owner) values
  ('b0000000-0000-0000-0000-000000000001', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000001', '1001', false, false),
  ('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000002', '1002', true, true),
  ('b0000000-0000-0000-0000-000000000003', 'Otra Admin', 'otra', 'a0000000-0000-0000-0000-000000000003', '1003', true, false);
insert into public.editions (id, year, stage) values ('e0000000-0000-0000-0000-000000000001', 2020, 'finished');
insert into public.editions (id, year, categories_close_at) values ('e0000000-0000-0000-0000-000000000002', 2021, now() + interval '1 day');
insert into public.categories (id, edition_id, title, title_key, origin, kind, status) values
  ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'De otro año', 'de otro año', 'required', 'person', 'selected'),
  ('c0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', 'Aprobada', 'aprobada', 'optional', 'person', 'approved'),
  ('c0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000002', 'Sin revisar', 'sin revisar', 'optional', null, 'suggested');
insert into public.category_supports (category_id, member_id) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002'),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001');

select tests.act_as_anon();
select throws_ok($$select admin_delete_edition('e0000000-0000-0000-0000-000000000002')$$, '42501', null, 'anon cannot delete');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select * from admin_count_edition()$$, 'P0001', 'not_admin', 'members cannot count');
select throws_ok($$select admin_delete_edition('e0000000-0000-0000-0000-000000000002')$$, 'P0001', 'not_admin', 'members cannot delete');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok($$select * from admin_count_edition()$$, 'P0001', 'not_owner', 'other admins cannot count');
select throws_ok($$select admin_delete_edition('e0000000-0000-0000-0000-000000000002')$$, 'P0001', 'not_owner', 'other admins cannot delete');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq($$select categories, supports from admin_count_edition()$$, $$values (2, 3)$$, 'counts everything in this edition, reviewed or not');
select throws_ok($$select admin_delete_edition('e0000000-0000-0000-0000-000000000001')$$, 'P0001', 'wrong_stage', 'an old page cannot delete another edition');
select throws_ok($$select admin_delete_edition(null)$$, 'P0001', 'wrong_stage', 'it has to say which one');

select tests.act_as_owner();
update public.editions set stage = 'nominations' where year = 2021;
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_delete_edition('e0000000-0000-0000-0000-000000000002')$$, 'P0001', 'wrong_stage', 'after the first stage it can no longer be deleted');

select tests.act_as_owner();
update public.editions set stage = 'categories', categories_close_at = now() - interval '1 minute' where year = 2021;
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select lives_ok($$select admin_delete_edition('e0000000-0000-0000-0000-000000000002')$$, 'the owner deletes it, even once closed');

select tests.act_as_owner();
select results_eq('select year from public.editions', array[2020], 'only that edition is gone');
select results_eq('select title from public.categories', array['De otro año'], 'with its categories');
select is((select count(*)::int from public.category_supports), 1, 'and its supports');
select is((select count(*)::int from public.members), 3, 'nobody leaves the guest list');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_delete_edition('e0000000-0000-0000-0000-000000000002')$$, 'P0001', 'no_edition', 'there is nothing left to delete');
select isnt(admin_create_edition(extract(year from now())::int, now() + interval '5 days'), null, 'and the awards can start again');

select tests.act_as_owner();
select * from finish();
rollback;
