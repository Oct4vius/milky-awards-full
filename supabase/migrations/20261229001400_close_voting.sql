-- End of stage 3: how many people are done, and on to the gala.

-- How many finished, never who. Only those who can sign in are waited for.
create function public.admin_voting_status() returns table (finished integer, voters integer)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  perform private.require_stage('voting');
  return query
    select (count(*) filter (where not exists (
              select 1 from private.voted_categories() c
               where not exists (select 1 from public.votes v where v.category_id = c.id and v.member_id = m.id)
           )))::integer,
           count(*)::integer
      from public.members m
     where m.active and m.discord_username is not null;
end $$;

-- Ties and categories without votes are for the gala: there is nothing to solve here.
create function public.admin_close_voting() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_edition public.editions;
begin
  perform private.require_admin();
  v_edition := private.lock_closed_stage('voting');
  update public.editions set stage = 'gala' where id = v_edition.id;
end $$;

grant execute on function
  public.admin_voting_status(),
  public.admin_close_voting()
to authenticated;
