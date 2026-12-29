-- LOCAL DEVELOPMENT ONLY. Never run this against a published project.
-- Email accounts with a Discord identity, so the app can be tested without Discord.
-- Password for all of them: milky-local

create function pg_temp.seed_user(p_id uuid, p_email text, p_discord_id text, p_username text)
returns void language sql as $$
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('milky-local', extensions.gen_salt('bf')), now(), now(), now(),
    '{"provider":"email","providers":["email","discord"]}', '{}', '', '', '', ''
  );
  insert into auth.identities (user_id, provider, provider_id, identity_data, last_sign_in_at, created_at, updated_at)
  values
    (p_id, 'email', p_id::text, jsonb_build_object('sub', p_id, 'email', p_email), now(), now(), now()),
    (p_id, 'discord', p_discord_id, jsonb_build_object('sub', p_discord_id, 'name', p_username || '#0'), now(), now(), now());
$$;

select pg_temp.seed_user('5eed0000-0000-0000-0000-000000000001', 'admin@local.test', '9001', 'admin_local');
select pg_temp.seed_user('5eed0000-0000-0000-0000-000000000002', 'miembro@local.test', '9002', 'miembro_local');
select pg_temp.seed_user('5eed0000-0000-0000-0000-000000000003', 'intruso@local.test', '9003', 'intruso_local');

insert into public.members (display_name, discord_username, is_admin, is_owner) values
  ('Admin Local', 'admin_local', true, true),
  ('Miembro Local', 'miembro_local', false, false),
  ('Nunca Entró', 'nunca_entro', false, false);

insert into public.editions (year, categories_close_at) values (2026, now() + interval '7 days');

-- Categories to look at -----------------------------------------------------------
insert into public.categories (edition_id, title, title_key, description, kind, origin, status, suggested_by)
select e.id, c.title, private.title_key(c.title), c.description, c.kind::public.category_kind,
       c.origin::public.category_origin, c.status::public.category_status,
       (select id from public.members where discord_username = c.author)
  from public.editions e,
       (values
         ('Jugador del año', 'El que cargó al grupo, o al menos lo intentó.', 'person', 'required', 'approved', 'admin_local'),
         ('Clip del año', null, 'moment', 'required', 'approved', 'admin_local'),
         ('Peor excusa para no jugar', 'La más floja que hayas escuchado este año.', 'person', 'optional', 'approved', 'miembro_local'),
         ('Grito más duro', 'El que despertó a los vecinos.', 'moment', 'optional', 'approved', 'admin_local'),
         ('El que siempre llega tarde', null, 'person', 'optional', 'approved', 'admin_local'),
         ('Mejor robo de kill', null, null, 'optional', 'suggested', 'miembro_local'),
         ('Micrófono más dañado', 'Suena como una licuadora.', null, 'optional', 'suggested', 'admin_local')
       ) c (title, description, kind, origin, status, author);

insert into public.category_supports (category_id, member_id)
select c.id, m.id
  from public.categories c
  join public.members m
    on (c.title = 'Grito más duro')
    or (c.title = 'Peor excusa para no jugar' and m.discord_username = 'admin_local');
