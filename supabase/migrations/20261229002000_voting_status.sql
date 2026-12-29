-- Whoever has signed in counts even if an admin removes them, as their votes do. Otherwise, removing people
-- for a moment and looking at the total would tell who has finished.
create or replace function public.admin_voting_status() returns table (finished integer, voters integer)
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
     where m.discord_username is not null and (m.active or m.discord_id is not null);
end $$;
