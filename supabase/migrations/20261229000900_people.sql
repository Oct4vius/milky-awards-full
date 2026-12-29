-- The guest list also holds people without an account: they can be nominated, but not sign in.

alter table public.members
  alter column discord_username drop not null,
  add constraint admins_can_sign_in check (discord_username is not null or not is_admin);

create function private.check_member_name(p_name text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_name is null or char_length(p_name) > 60 then
    raise exception 'invalid_name';
  end if;
end $$;

-- Someone without an account is only a name, so nobody else can have it.
create function private.assert_name_free(p_name text, p_username text, p_except uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_key text := private.title_key(p_name);
  v_active boolean;
begin
  -- Two people adding the same name at once would not see each other.
  perform pg_advisory_xact_lock(hashtextextended(v_key, 1));

  select bool_or(m.active) into v_active from public.members m
   where private.title_key(m.display_name) = v_key
     and m.id is distinct from p_except
     and (p_username is null or m.discord_username is null);
  if v_active then
    raise exception 'person_exists';
  elsif not v_active then
    raise exception 'person_removed';
  end if;
end $$;

-- For the functions that let members nominate someone who is not in the list.
create function private.add_person(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := private.tidy(p_name);
  v_id uuid;
begin
  perform private.check_member_name(v_name);
  perform private.assert_name_free(v_name, null);
  insert into public.members (display_name) values (v_name) returning id into v_id;
  return v_id;
end $$;

-- Same as before, except that an empty username means that they cannot sign in.
create or replace function public.admin_save_member(
  p_id uuid, p_display_name text, p_discord_username text, p_is_admin boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := private.tidy(p_display_name);
  v_username text := nullif(private.normalize_username(p_discord_username), '');
  v_member_id uuid;
begin
  perform private.require_admin();

  perform private.check_member_name(v_name);
  if v_username !~ '^[a-z0-9_.]{2,32}$' then
    raise exception 'invalid_username';
  end if;

  if exists (select 1 from public.members where id = p_id and is_owner)
     and (private.current_member_id() <> p_id
          or not coalesce(p_is_admin, false)
          or not exists (select 1 from public.members where id = p_id and discord_username = v_username)) then
    raise exception 'owner_protected';
  end if;

  if v_username is null and p_is_admin then
    raise exception 'username_required';
  end if;
  perform private.assert_name_free(v_name, v_username, p_id);

  if p_id is null then
    insert into public.members (display_name, discord_username, is_admin)
    values (v_name, v_username, coalesce(p_is_admin, false))
    returning id into v_member_id;
    return v_member_id;
  end if;

  -- Changing the username also takes the access away, see below.
  if not coalesce(p_is_admin, false)
     or exists (select 1 from public.members where id = p_id and discord_username is distinct from v_username) then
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
