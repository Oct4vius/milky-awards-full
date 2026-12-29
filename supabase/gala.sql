-- LOCAL ONLY. Moves the vote on to the gala, to try it: npm run db:gala
-- One award with a tie, one that nobody voted, and one winner in each of the others.
insert into public.votes (category_id, member_id, finalist_id)
select f.category_id, m.id, f.id
  from (
    select f.*, dense_rank() over (order by c.position) as award,
           row_number() over (partition by f.category_id order by f.id) as place
      from public.finalists f
      join public.categories c on c.id = f.category_id
  ) f
  join (
    select id, row_number() over (order by display_name) as voter from public.members where active
  ) m on m.voter <= 2 and f.place = case when f.award = 2 then m.voter else 1 end
 where f.award <> 3
on conflict (category_id, member_id) do update set finalist_id = excluded.finalist_id;

update public.editions set stage = 'gala', voting_close_at = now();
