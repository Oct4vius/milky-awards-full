-- Same as before, except for the lock.
create or replace function public.claim_membership() returns public.members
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

  -- One at a time per account. Two tabs signing in for the first time would both look for an
  -- unclaimed invite, and the second would be told that it has none.
  perform pg_advisory_xact_lock(hashtextextended(v_discord_id, 0));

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
