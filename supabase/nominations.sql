-- LOCAL ONLY. Moves the seed on to the second stage, to try it: npm run db:nominations
insert into public.members (display_name) values
  ('Tía Ángela'), ('Primo Juan'), ('Mengana de los Palotes y Compañía'), ('Zutano'), ('Perencejo'), ('La Vecina');

update public.categories set status = 'approved', kind = 'moment' where status = 'suggested';
update public.categories c
   set status = 'selected', position = o.place
  from (select id, row_number() over (order by kind, title) as place from public.categories) o
 where o.id = c.id;

update public.editions
   set stage = 'nominations', categories_close_at = now(), nominations_close_at = now() + interval '7 days';

-- Two clips of the admin: one that everyone sees and one to review.
insert into public.clips (category_id, author_id, title, youtube_id, status)
select c.id, m.id, v.title, 'dQw4w9WgXcQ', v.status::public.clip_status
  from (values ('Clip del año', 'La caída del siglo', 'approved'), ('Grito más duro', 'A las tres de la mañana', 'pending'))
       v (category, title, status)
  join public.categories c on c.title = v.category
  join public.members m on m.discord_username = 'admin_local';
