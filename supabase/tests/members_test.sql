begin;
select plan(36);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'fulano', 'https://x/a.png');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000003', '1003', 'intruso');
update auth.users set raw_user_meta_data = '{"name":"pendiente#0"}' where id = 'a0000000-0000-0000-0000-000000000003';
insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000004', 'pendiente@test.local');

insert into public.members (id, display_name, discord_username, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'Fulano', 'viejo', false),
  ('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', true),
  ('b0000000-0000-0000-0000-000000000005', 'Pendiente', 'pendiente', false);

-- Admin manages the invite list -------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select is((select is_admin from claim_membership()), true, 'an invited admin signs in');
select lives_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Fulano', ' @Fulano ', false)$$,
  'an admin types a username with @, capitals and spaces');
select throws_ok($$select admin_save_member(null, 'Otro', '@FULANO', false)$$, 'P0001', 'username_taken', 'usernames are unique');
select throws_ok($$select admin_save_member(null, '  ', 'nuevo', false)$$, 'P0001', 'invalid_name', 'a name is required');
select throws_ok($$select admin_save_member(null, 'Nuevo', 'no vale!', false)$$, 'P0001', 'invalid_username', 'usernames follow Discord rules');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-0000000000ff', 'Nadie', 'nadie', false)$$, 'P0001', 'member_not_found', 'cannot edit a missing member');
select isnt(admin_save_member(null, 'Nueva', 'nueva', false), null, 'an admin invites someone');
select is((select count(*)::int from admin_list_members()), 4, 'an admin lists every invite');
select throws_ok($$select admin_set_member_active('b0000000-0000-0000-0000-000000000002', false)$$, 'P0001', 'last_admin', 'the last admin cannot be deactivated');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', false)$$, 'P0001', 'last_admin', 'the last admin cannot be demoted');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefaa', true)$$, 'P0001', 'username_locked', 'an admin cannot lock themselves out with a typo');
select admin_save_member('b0000000-0000-0000-0000-000000000005', 'Pendiente', 'pendiente', true);
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', false)$$, 'P0001', 'last_admin', 'an admin who never signed in does not count');
select admin_save_member('b0000000-0000-0000-0000-000000000005', 'Pendiente', 'pendiente', false);

-- A guest claims the invite -----------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is((select discord_id from claim_membership()), '1001', 'claiming binds the Discord id');
select is((select avatar_url from claim_membership()), 'https://x/a.png', 'claiming refreshes the avatar');
select tests.act_as_owner();
update auth.identities set identity_data = identity_data || '{"name":"otro#0"}' where provider_id = '1001';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is((select display_name from claim_membership()), 'Fulano', 'a renamed account keeps its membership');

-- What a regular member can and cannot do ----------------------------------------
select is((select count(*)::int from members), 4, 'members see each other');
select throws_ok('select discord_username from members', '42501', null, 'Discord usernames are hidden from members');
select throws_ok('select * from admin_list_members()', 'P0001', 'not_admin', 'members cannot list invites');
select throws_ok($$select admin_save_member(null, 'X', 'equis', true)$$, 'P0001', 'not_admin', 'members cannot invite');
select throws_ok($$select admin_set_member_active('b0000000-0000-0000-0000-000000000005', false)$$, 'P0001', 'not_admin', 'members cannot deactivate');
select throws_ok('update members set is_admin = true', '42501', null, 'no direct updates');
select throws_ok($$insert into members (display_name, discord_username) values ('X', 'equis')$$, '42501', null, 'no direct inserts');
select throws_ok('delete from members', '42501', null, 'no direct deletes');

-- People without an invite ------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'editable profile metadata is not trusted');
select is_empty('select id from members', 'outsiders see nobody');
select tests.act_as('a0000000-0000-0000-0000-000000000004');
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'an email account gets nothing');

-- Old Discord tags, where many people could share the name before the #
select tests.act_as_owner();
update auth.identities set identity_data = identity_data || '{"name":"pendiente#1234"}' where provider_id = '1003';
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'an old tag is not the username before its #');
select tests.act_as_owner();
update auth.identities set identity_data = identity_data || '{"name":"intruso#0"}' where provider_id = '1003';

-- A claimed invite cannot be taken over by reusing the username
select tests.act_as_owner();
update public.members set discord_username = 'intruso' where id = 'b0000000-0000-0000-0000-000000000001';
select tests.act_as('a0000000-0000-0000-0000-000000000003');
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'a claimed invite cannot be taken over');

-- Nor handed over by an admin, who would then read and change the secret votes of its owner
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Fulano', 'cuenta_del_admin', false)$$, 'P0001', 'username_locked', 'a claimed invite keeps its account');
select throws_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Fulano', '', false)$$, 'P0001', 'username_locked', 'which cannot be taken away either');
select lives_ok($$select admin_save_member('b0000000-0000-0000-0000-000000000001', 'Fulanito', 'intruso', false)$$, 'the rest can change');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select isnt_empty('select id from members', 'and its owner is still in');

-- Losing access takes effect at once
select tests.act_as_owner();
update public.members set discord_username = 'otro' where id = 'b0000000-0000-0000-0000-000000000001';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select claim_membership();
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select admin_set_member_active('b0000000-0000-0000-0000-000000000001', false);
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is_empty('select id from members', 'a deactivated member loses access with the session open');
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'a deactivated member cannot claim again');

-- Signed-out visitors
select tests.act_as_anon();
select throws_ok('select id from members', '42501', null, 'anon reads nothing');
select throws_ok('select claim_membership()', '42501', null, 'anon runs nothing');

select tests.act_as_owner();
select * from finish();
rollback;
