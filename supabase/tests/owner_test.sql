begin;
select plan(17);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'duena');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'jefa');
insert into public.members (id, display_name, discord_username, user_id, discord_id, is_admin, is_owner) values
  ('b0000000-0000-0000-0000-000000000001', 'La Dueña', 'duena', 'a0000000-0000-0000-0000-000000000001', '1001', true, true),
  ('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000002', '1002', true, false),
  ('b0000000-0000-0000-0000-000000000003', 'Fulano', 'fulano', null, null, false, false);

select throws_ok($$update public.members set is_owner = true where discord_username = 'jefa'$$, '23505', null, 'there is only one owner');
select throws_ok($$update public.members set active = false where is_owner$$, '23514', null, 'the owner is always in');
select throws_ok($$update public.members set is_admin = false where is_owner$$, '23514', null, 'the owner is always an admin');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$update members set is_owner = true$$, '42501', null, 'an admin cannot take it');
select throws_ok($$select admin_set_member_active('b0000000-0000-0000-0000-000000000001', false)$$, 'P0001', 'owner_protected', 'another admin cannot remove the owner');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'La Dueña', 'cuenta_nueva', true)$$, 'P0001', 'owner_protected', 'nor point the row at another account');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'La Dueña', 'duena', false)$$, 'P0001', 'owner_protected', 'nor demote the owner');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Payasa', 'duena', true)$$, 'P0001', 'owner_protected', 'nor change the name');
select lives_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000003', 'Fulanito', 'fulano', false)$$, 'the rest can still be edited');
select lives_ok($$select admin_set_member_active('b0000000-0000-0000-0000-000000000003', false)$$, 'and removed');

select tests.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Doña', 'duena', true)$$, 'the owner changes their own name');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Doña', 'duenaa', true)$$, 'P0001', 'owner_protected', 'but cannot lock themselves out with a typo');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Doña', 'duena', false)$$, 'P0001', 'owner_protected', 'nor stop being an admin');
select throws_ok($$select admin_set_member_active('b0000000-0000-0000-0000-000000000001', false)$$, 'P0001', 'owner_protected', 'nor leave');
select lives_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', false)$$, 'and can demote other admins');

-- Discord usernames change. Signing in keeps the row up to date, and the owner stays.
select tests.act_as_owner();
update auth.identities set identity_data = jsonb_set(identity_data, '{name}', '"duena_nueva#0"') where provider_id = '1001';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is((claim_membership()).is_owner, true, 'signing in keeps the owner');
select tests.act_as_owner();
select is((select discord_username || ' ' || display_name from public.members where is_owner), 'duena_nueva Doña', 'with the new username');

select * from finish();
rollback;
