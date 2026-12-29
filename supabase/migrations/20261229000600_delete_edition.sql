-- Awards opened by mistake can be deleted, but only during the first stage: after it, the group's
-- nominations and votes would go with them. Only the owner can, not every admin.

alter table public.members add column is_owner boolean not null default false;
create unique index one_owner on public.members ((true)) where is_owner;

-- Being the owner belongs to a Discord account. An admin can point a row at another account, and
-- that must not hand over the awards.
create function private.keep_owner_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.discord_id is not null and new.discord_id is distinct from old.discord_id then
    new.is_owner := false;
  end if;
  return new;
end $$;

create trigger keep_owner_account before update on public.members
  for each row execute function private.keep_owner_account();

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

-- What would be lost, for the warning.
create function public.admin_count_edition() returns table (categories integer, supports integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return query
    select count(distinct c.id)::integer, count(s.category_id)::integer
      from public.editions e
      join public.categories c on c.edition_id = e.id
      left join public.category_supports s on s.category_id = c.id
     where e.stage <> 'finished';
end $$;

-- It says which edition, so that a page left open cannot delete a newer one.
create function public.admin_delete_edition(p_edition uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_owner();
  v_edition := private.lock_stage('categories');
  if v_edition.id is distinct from p_edition then
    raise exception 'wrong_stage';
  end if;
  delete from public.editions where id = v_edition.id;
end $$;

grant execute on function
  public.admin_count_edition(),
  public.admin_delete_edition(uuid)
to authenticated;
