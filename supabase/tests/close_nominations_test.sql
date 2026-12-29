begin;
select plan(32);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'fulano');
insert into public.members (id, display_name, discord_username, user_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000001', true),
  ('b0000000-0000-0000-0000-000000000002', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000002', false);
insert into public.editions (id, year, stage, categories_close_at, nominations_close_at) values
  ('c0000000-0000-0000-0000-000000000001', 2026, 'nominations', now(), now() + interval '1 day');

-- Nominated people are C1, C2...; voters are V1, V2...
insert into public.members (display_name) select 'C' || n from generate_series(1, 6) n;
insert into public.members (display_name) select 'V' || n from generate_series(1, 20) n;

create function tests.category(p_title text, p_kind public.category_kind default 'person') returns uuid language sql as $$
  insert into public.categories (edition_id, title, title_key, kind, origin, status, position)
  values ('c0000000-0000-0000-0000-000000000001', p_title, lower(p_title), p_kind, 'optional', 'selected', 1) returning id
$$;
-- tests.person_votes('A', '{5,4}'): five nominations for C1 and four for C2.
create function tests.person_votes(p_title text, p_counts integer[]) returns void language sql as $$
  with wanted as (
    select n as candidate, row_number() over (order by n, k) as voter
      from unnest(p_counts) with ordinality c (total, n), generate_series(1, c.total) k
  )
  insert into public.nominations (category_id, member_id, person_id)
  select (select id from public.categories where title = p_title),
         (select id from public.members where display_name = 'V' || voter),
         (select id from public.members where display_name = 'C' || candidate)
    from wanted
$$;
create function tests.finalists(p_title text) returns text language sql security definer as $$
  select string_agg(coalesce(m.display_name, k.title), ',' order by coalesce(m.display_name, k.title))
    from public.finalists f
    join public.categories c on c.id = f.category_id
    left join public.members m on m.id = f.person_id
    left join public.clips k on k.id = f.clip_id
   where c.title = p_title
$$;
grant execute on function tests.finalists(text) to authenticated;

select tests.category(t) from unnest('{Clara,Quinto,Muchos,Inactivo}'::text[]) t;
select tests.person_votes('Clara', '{5,4,3,2,1}');
select tests.person_votes('Quinto', '{5,4,3,2,2,1}');
select tests.person_votes('Muchos', '{3,1,1,1,1,1}');
select tests.person_votes('Inactivo', '{1,1,1}');

-- Clips: one approved with a nomination, one approved without, one waiting, one rejected.
select tests.category('Clips', 'moment');
insert into public.clips (category_id, author_id, title, youtube_id, status)
select (select id from public.categories where title = 'Clips'), m.id, v.title, 'dQw4w9WgXcQ', v.status::public.clip_status
  from (values ('V1', 'Bueno', 'approved'), ('V2', 'Solo', 'approved'), ('V3', 'Espera', 'pending'), ('V4', 'Malo', 'rejected')) v (author, title, status)
  join public.members m on m.display_name = v.author;
insert into public.nominations (category_id, member_id, clip_id)
select c.category_id, m.id, c.id
  from (values ('V1', 'Bueno'), ('V3', 'Espera'), ('V4', 'Malo')) v (voter, title)
  join public.clips c on c.title = v.title
  join public.members m on m.display_name = v.voter;

-- While it is open ------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok('select * from admin_nomination_status()', 'P0001', 'not_admin', 'members cannot look');
select throws_ok($$select admin_close_nominations(now() + interval '1 day')$$, 'P0001', 'not_admin', 'nor close');
select throws_ok($$select admin_drop_category(gen_random_uuid())$$, 'P0001', 'not_admin', 'nor drop');
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select admin_close_nominations(now() + interval '1 day')$$, 'P0001', 'stage_still_open', 'not while people nominate');
select throws_ok($$select admin_drop_category((select category_id from admin_nomination_status() where title = 'Clips'))$$, 'P0001', 'stage_still_open', 'nor drop: it may still get candidates');
select results_eq(
  $$select title, enough, pending_clips from admin_nomination_status() where title in ('Clara', 'Clips') order by title$$,
  $$values ('Clara', true, 0), ('Clips', false, 1)$$, 'says which ones are ready');
select is(pg_get_function_result('public.admin_nomination_status()'::regprocedure),
  'TABLE(category_id uuid, title text, enough boolean, pending_clips integer)', 'and nothing about who is winning');

-- Closed, with things to solve ---------------------------------------------------------------
select admin_set_deadline(null);
select throws_ok($$select admin_close_nominations(now() + interval '1 day')$$, 'P0001', 'pending_clips', 'there is a clip to review');
select admin_review_clip((select id from admin_list_clips() where title = 'Espera'), false);
select throws_ok($$select admin_close_nominations(now() - interval '1 day')$$, 'P0001', 'deadline_in_past', 'the vote needs a date to come');
select throws_ok($$select admin_close_nominations(now() + interval '1 day')$$, 'P0001', 'not_enough_candidates', 'one candidate is not a contest');
select throws_ok($$select admin_drop_category((select category_id from admin_nomination_status() where title = 'Clara'))$$, 'P0001', 'category_has_enough', 'only those without candidates can go');
select throws_ok($$select admin_drop_category(gen_random_uuid())$$, 'P0001', 'category_not_found', 'an unknown one');
select lives_ok($$select admin_drop_category((select category_id from admin_nomination_status() where title = 'Clips'))$$, 'drops it');
select is_empty($$select * from admin_nomination_status() where title = 'Clips'$$, 'it is out');
select is((select status::text from list_categories() where title = 'Clips'), 'discarded', 'like those that did not make it');
select throws_ok($$select admin_drop_category((select id from list_categories() where title = 'Clips'))$$, 'P0001', 'category_not_found', 'only once');

-- Someone removed does not count.
select admin_set_member_active((select id from members where display_name = 'C3'), false);
select is((select enough from admin_nomination_status() where title = 'Inactivo'), true, 'two of the three are left');

-- On to the vote -------------------------------------------------------------------------------
select lives_ok($$select admin_close_nominations(now() + interval '1 day')$$, 'moves on');
select is(tests.finalists('Inactivo'), 'C1,C2', 'the removed one is not a finalist');
select is(tests.finalists('Clara'), 'C1,C2,C4,C5', 'the next one takes the place');
select is(tests.finalists('Quinto'), 'C1,C2,C4,C5', 'four and no more');
select is(tests.finalists('Muchos'), 'C1,C2,C4,C5,C6', 'everyone tied for the fourth place passes');
select is(tests.finalists('Clips'), null, 'a dropped category has none');
select results_eq('select stage::text, voting_close_at > now() from editions', $$values ('voting', true)$$, 'the vote is open');
select throws_ok($$select admin_close_nominations(now() + interval '1 day')$$, 'P0001', 'wrong_stage', 'once');
select throws_ok($$select admin_nomination_status()$$, 'P0001', 'wrong_stage', 'and that is it');
select throws_ok('select * from finalists', '42501', null, 'the finalists are read through functions, also by admins');

-- The cut on its own: ties, clips and empty categories --------------------------------------------
select tests.act_as_owner();
create function tests.passes(p_title text) returns text language sql as $$
  select string_agg(coalesce(m.display_name, k.title), ',' order by coalesce(m.display_name, k.title))
    from private.nomination_cut('c0000000-0000-0000-0000-000000000001') n
    left join public.members m on m.id = n.person_id
    left join public.clips k on k.id = n.clip_id
   where n.passes and n.category_id = (select id from public.categories where title = p_title)
$$;
update public.members set active = true;
select is(tests.passes('Clara'), 'C1,C2,C3,C4', '5,4,3,2,1: four pass');
select is(tests.passes('Quinto'), 'C1,C2,C3,C4,C5', '5,4,3,2,2,1: five pass');
select is(tests.passes('Muchos'), 'C1,C2,C3,C4,C5,C6', '3,1,1,1,1,1: everyone passes');
update public.categories set status = 'selected' where title = 'Clips';
select is(tests.passes('Clips'), 'Bueno', 'only approved clips that someone nominated');

-- No categories left.
delete from public.finalists;
update public.categories set status = 'discarded';
update public.editions set stage = 'nominations';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select admin_close_nominations(now() + interval '1 day')$$, 'P0001', 'no_categories', 'nothing to vote on');

select * from finish();
rollback;
