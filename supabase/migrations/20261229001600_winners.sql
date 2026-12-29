-- The winners of every finished edition, for the whole group. While a gala goes on they stay out,
-- because the stream arrives late and the web would spoil it.
create function public.list_winners() returns table (
  year integer, category_id uuid, title text, kind public.category_kind,
  name text, avatar_url text, path text, youtube_id text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_member();
  return query
    select e.year, c.id, c.title, c.kind, coalesce(m.display_name, k.title), m.avatar_url, k.path, k.youtube_id
      from public.editions e
      join public.categories c on c.edition_id = e.id and c.revealed_at is not null
      left join public.winners w on w.category_id = c.id -- none if nobody voted
      left join public.finalists f on f.id = w.finalist_id
      left join public.members m on m.id = f.person_id
      left join public.clips k on k.id = f.clip_id
     where e.stage = 'finished'
     order by e.year desc, c.position, c.id, 5;
end $$;

grant execute on function public.list_winners() to authenticated;
