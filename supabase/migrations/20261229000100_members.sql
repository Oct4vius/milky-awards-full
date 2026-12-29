-- Invite-only membership. The invite list is also the list of people who can be nominated.

-- Nothing is reachable through the API unless a migration grants it explicitly.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

create schema private;
grant usage on schema private to authenticated;

create function private.normalize_username(p_username text) returns text
language sql immutable set search_path = '' as $$
  select lower(ltrim(btrim(p_username), '@'))
$$;

create table public.members (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  discord_username text not null unique check (discord_username ~ '^[a-z0-9_.]{2,32}$'),
  -- Both are empty until the person signs in for the first time.
  discord_id text unique,
  user_id uuid unique references auth.users (id) on delete set null,
  avatar_url text,
  is_admin boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Who is calling ------------------------------------------------------------------

create function private.current_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.members where user_id = (select auth.uid()) and active
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.members where id = private.current_member_id()), false)
$$;

create function private.require_member() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_member_id uuid := private.current_member_id();
begin
  if v_member_id is null then
    raise exception 'not_a_member';
  end if;
  return v_member_id;
end $$;

create function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'not_admin';
  end if;
  return private.current_member_id();
end $$;

-- Signing in ----------------------------------------------------------------------

create function public.claim_membership() returns public.members
language plpgsql security definer set search_path = '' as $$
declare
  v_discord_id text;
  v_username text;
  v_avatar text;
  v_member public.members;
begin
  -- Discord ends today's usernames in #0. Old tags such as fulano#1234 stay whole, so they match
  -- no invite: many people could share the name before the #.
  -- auth.identities is written by Supabase Auth. User metadata can be edited by the user.
  select i.provider_id,
         private.normalize_username(regexp_replace(i.identity_data ->> 'name', '#0$', '')),
         i.identity_data ->> 'picture'
    into v_discord_id, v_username, v_avatar
    from auth.identities i
   where i.user_id = (select auth.uid()) and i.provider = 'discord';

  if v_discord_id is null then
    raise exception 'not_invited';
  end if;

  select * into v_member from public.members where discord_id = v_discord_id for update;
  if v_member.id is null then
    select * into v_member from public.members
     where discord_username = v_username and discord_id is null for update;
  end if;

  if v_member.id is null or not v_member.active then
    raise exception 'not_invited';
  end if;

  update public.members m
     set discord_id = v_discord_id,
         user_id = (select auth.uid()),
         avatar_url = v_avatar,
         discord_username = case
           when v_username ~ '^[a-z0-9_.]{2,32}$'
            and not exists (select 1 from public.members o where o.discord_username = v_username and o.id <> m.id)
           then v_username
           else m.discord_username
         end
   where m.id = v_member.id
  returning * into v_member;

  return v_member;
end $$;

-- Managing the invite list ----------------------------------------------------------

-- Raises last_admin if the change would leave nobody in charge. An admin who has never signed in
-- does not count: nobody knows yet whether they can.
create function private.assert_admin_remains(p_leaving uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.members where is_admin and active order by id for update;
  if not exists (
    select 1 from public.members where is_admin and active and user_id is not null and id <> p_leaving
  ) then
    raise exception 'last_admin';
  end if;
end $$;

create function public.admin_list_members() returns setof public.members
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query select * from public.members order by active desc, display_name;
end $$;

create function public.admin_save_member(
  p_id uuid, p_display_name text, p_discord_username text, p_is_admin boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(p_display_name);
  v_username text := private.normalize_username(p_discord_username);
  v_member_id uuid;
begin
  perform private.require_admin();

  if v_name is null or char_length(v_name) not between 1 and 60 then
    raise exception 'invalid_name';
  end if;
  if v_username is null or v_username !~ '^[a-z0-9_.]{2,32}$' then
    raise exception 'invalid_username';
  end if;

  if p_id is null then
    insert into public.members (display_name, discord_username, is_admin)
    values (v_name, v_username, coalesce(p_is_admin, false))
    returning id into v_member_id;
    return v_member_id;
  end if;

  -- Changing the username also takes the access away, see below.
  if not coalesce(p_is_admin, false)
     or exists (select 1 from public.members where id = p_id and discord_username <> v_username) then
    perform private.assert_admin_remains(p_id);
  end if;

  -- A different username means a different account: the old one loses access.
  update public.members
     set display_name = v_name,
         is_admin = coalesce(p_is_admin, false),
         discord_id = case when discord_username = v_username then discord_id end,
         user_id = case when discord_username = v_username then user_id end,
         discord_username = v_username
   where id = p_id
  returning id into v_member_id;

  if v_member_id is null then
    raise exception 'member_not_found';
  end if;
  return v_member_id;
exception
  when unique_violation then
    raise exception 'username_taken';
end $$;

create function public.admin_set_member_active(p_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if not p_active then
    perform private.assert_admin_remains(p_id);
  end if;
  update public.members set active = p_active where id = p_id;
  if not found then
    raise exception 'member_not_found';
  end if;
end $$;

-- Access --------------------------------------------------------------------------

alter table public.members enable row level security;

create policy "members see each other" on public.members for select to authenticated
  using ((select private.current_member_id()) is not null);

grant select (id, display_name, avatar_url, is_admin, active) on public.members to authenticated;

grant execute on function private.current_member_id(), private.is_admin() to authenticated;
grant execute on function
  public.claim_membership(),
  public.admin_list_members(),
  public.admin_save_member(uuid, text, text, boolean),
  public.admin_set_member_active(uuid, boolean)
to authenticated;
