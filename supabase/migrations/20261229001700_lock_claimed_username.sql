-- An invite belongs to the first account that signs in with it. An admin could hand it over to an account
-- of their own, and with it the secret votes and nominations of that person: to read them, and to change
-- them. The username still follows Discord by itself, see claim_membership. Whoever loses their account is
-- removed and invited again.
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

  if exists (
    select 1 from public.members
     where id = p_id and discord_id is not null and discord_username is distinct from v_username
  ) then
    raise exception 'username_locked';
  end if;
  if not coalesce(p_is_admin, false) then
    perform private.assert_admin_remains(p_id);
  end if;

  update public.members
     set display_name = v_name,
         is_admin = coalesce(p_is_admin, false),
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
