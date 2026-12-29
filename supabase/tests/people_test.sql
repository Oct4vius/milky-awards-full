begin;
select plan(21);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'duena');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'primo juan');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'juancito');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000004', '1004', 'luna');
insert into public.members (id, display_name, discord_username, user_id, discord_id, is_admin, is_owner) values
  ('b0000000-0000-0000-0000-000000000001', 'La Dueña', 'duena', 'a0000000-0000-0000-0000-000000000001', '1001', true, true),
  ('b0000000-0000-0000-0000-000000000004', 'Luna', 'luna', 'a0000000-0000-0000-0000-000000000004', '1004', false, false);

-- An admin adds someone who has no account ------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok($$select admin_save_member(null, ' Primo  Juan ', '', false)$$, 'someone without a username can be in the list');
select throws_ok($$select admin_save_member(null, 'Tía', '', true)$$, 'P0001', 'username_required', 'but not as an admin');
select throws_ok($$select admin_save_member(null, 'primo juán', null, false)$$, 'P0001', 'person_exists', 'the same name twice would be the same person');
select throws_ok($$select admin_save_member(null, 'Primo Juan', 'primo_juan', false)$$, 'P0001', 'person_exists', 'inviting them later means editing, not adding');
select throws_ok($$select admin_save_member(null, 'Tía', 'a b', false)$$, 'P0001', 'invalid_username', 'a wrong username is still an error');
select lives_ok($$select admin_save_member(null, 'Luna', 'otra_luna', false)$$, 'two people with an account can share a name');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'La Dueña', '', true)$$, 'P0001', 'owner_protected', 'the owner keeps their username');
select throws_ok($$select private.add_person('Alguien')$$, '42501', null, 'nobody adds people except through our functions');

select tests.act_as_owner();
select is(
  (select display_name || '/' || coalesce(discord_username, 'none') from public.members where display_name like 'Primo%'),
  'Primo Juan/none', 'the name is tidied');

-- Someone adds a person while nominating ---------------------------------------------
select isnt(private.add_person('Vecina'), null, 'adding returns who it is');
select is((select discord_username is null and not is_admin and active from public.members where display_name = 'Vecina'), true, 'only to be nominated');
select throws_ok($$select private.add_person('  primo   juán ')$$, 'P0001', 'person_exists', 'accents, capitals and spaces do not make another person');
select throws_ok($$select private.add_person('LUNA')$$, 'P0001', 'person_exists', 'nor does having an account');
select throws_ok($$select private.add_person('  ')$$, 'P0001', 'invalid_name', 'a name is needed');
select throws_ok($$select private.add_person(repeat('a', 61))$$, 'P0001', 'invalid_name', 'and not a long one');
update public.members set active = false where display_name = 'Vecina';
select throws_ok($$select private.add_person('vecina')$$, 'P0001', 'person_removed', 'who was removed does not come back like this');

-- The door ---------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select claim_membership()$$, 'P0001', 'not_invited', 'a matching name opens nothing');

select tests.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok(
  $$select admin_save_member((select id from admin_list_members() where display_name = 'Primo Juan'), 'Primo Juan', 'juancito', false)$$,
  'an admin gives them a username');
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select is((claim_membership()).display_name, 'Primo Juan', 'and they are in, as the same person');

-- From then on the invite is theirs. Losing access is being removed from the list.
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select admin_save_member((select id from admin_list_members() where display_name = 'Primo Juan'), 'Primo Juan', '', false)$$, 'P0001', 'username_locked', 'the username cannot be emptied');
select admin_set_member_active((select id from admin_list_members() where display_name = 'Primo Juan'), false);
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok($$select claim_membership()$$, 'P0001', 'not_invited', 'and the account is out');

select * from finish();
rollback;
