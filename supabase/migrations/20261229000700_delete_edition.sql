-- Awards opened by mistake can be deleted, but only during the first stage: after it, the group's
-- nominations and votes would go with them. Only the owner can, not every admin.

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
