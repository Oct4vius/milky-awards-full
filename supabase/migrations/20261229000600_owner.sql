-- One person owns the awards. It is set by hand, in the database.

alter table public.members
  add column is_owner boolean not null default false,
  -- Nobody could let the owner back in, so the owner never leaves.
  add constraint owner_stays check (not is_owner or (is_admin and active));

create unique index one_owner on public.members ((true)) where is_owner;

create function private.require_owner() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_member_id uuid := private.require_admin();
begin
  if not exists (select 1 from public.members where id = v_member_id and is_owner) then
    raise exception 'not_owner';
  end if;
  return v_member_id;
end $$;

-- Same as before, except that only the owner edits the owner, and only the name. The username
-- follows Discord by itself, see claim_membership.
create or replace function public.admin_save_member(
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

  if exists (select 1 from public.members where id = p_id and is_owner)
     and (private.current_member_id() <> p_id
          or not coalesce(p_is_admin, false)
          or not exists (select 1 from public.members where id = p_id and discord_username = v_username)) then
    raise exception 'owner_protected';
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

-- Same as before, except that the owner cannot be removed.
create or replace function public.admin_set_member_active(p_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if exists (select 1 from public.members where id = p_id and is_owner) then
    raise exception 'owner_protected';
  end if;
  if not p_active then
    perform private.assert_admin_remains(p_id);
  end if;
  update public.members set active = p_active where id = p_id;
  if not found then
    raise exception 'member_not_found';
  end if;
end $$;
