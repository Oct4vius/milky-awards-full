-- LOCAL ONLY. Moves the second stage on to the vote, to try it: npm run db:voting
update public.clips set status = 'approved';
insert into public.clips (category_id, author_id, title, youtube_id, status)
select c.id, m.id, v.title, 'dQw4w9WgXcQ', 'approved'
  from public.categories c
  cross join (values ('El que nadie vio venir', 'miembro_local'), ('Se cayó el internet', 'admin_local')) v (title, author)
  join public.members m on m.discord_username = v.author
 where c.kind = 'moment';

insert into public.finalists (category_id, clip_id) select category_id, id from public.clips;
insert into public.finalists (category_id, person_id)
select c.id, m.id
  from public.categories c
  join public.members m on m.display_name in ('Miembro Local', 'Mengana de los Palotes y Compañía', 'Tía Ángela', 'Zutano')
 where c.kind = 'person';

update public.editions
   set stage = 'voting', nominations_close_at = now(), voting_close_at = now() + interval '7 days';
