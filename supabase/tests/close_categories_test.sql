begin;
select plan(25);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'uno');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'jefa');
insert into public.members (id, display_name, discord_username, user_id, discord_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'Uno', 'uno', 'a0000000-0000-0000-0000-000000000001', '1001', false),
  ('b0000000-0000-0000-0000-000000000002', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000002', '1002', true),
  ('b0000000-0000-0000-0000-000000000003', 'Tres', 'tres', null, null, false);
insert into public.editions (id, year, categories_close_at)
values ('e0000000-0000-0000-0000-000000000001', 2026, now() + interval '5 days');

-- 6 required and 11 optional: 9 places. Supports: o1-o8 have 3, o9-o10 have 2, o11 has 1.
create function tests.add_category(p_title text, p_origin public.category_origin, p_supports int) returns void
language sql as $$
  with c as (
    insert into public.categories (edition_id, title, title_key, kind, origin, status)
    values ('e0000000-0000-0000-0000-000000000001', p_title, private.title_key(p_title), 'person', p_origin, 'approved')
    returning id
  )
  insert into public.category_supports (category_id, member_id)
  select c.id, m.id from c, (select id from public.members order by id limit p_supports) m;
$$;
create function tests.cat(p_title text) returns uuid language sql stable security definer as $$
  select id from public.categories where title = p_title
$$;
grant execute on function tests.cat(text) to authenticated;
select tests.add_category('req' || n, 'required', 0) from generate_series(1, 6) n;
select tests.add_category('opt' || n, 'optional', case when n <= 8 then 3 when n <= 10 then 2 else 1 end) from generate_series(1, 11) n;

select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok('select * from admin_preview_cut()', 'P0001', 'not_admin', 'members cannot preview the cut');
select throws_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'P0001', 'not_admin', 'members cannot close the stage');

select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq(
  'select outcome, count(*)::int from admin_preview_cut() group by 1 order by 1',
  $$values ('in', 14), ('out', 1), ('tied', 2)$$, 'two compete for the last place');
select is((select distinct open_places from admin_preview_cut()), 1, 'the preview says how many places are left to choose');
select throws_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'P0001', 'stage_still_open', 'not before the deadline');
select admin_set_deadline(null);

select tests.act_as_owner();
insert into public.categories (edition_id, title, title_key, origin, status)
values ('e0000000-0000-0000-0000-000000000001', 'pendiente', 'pendiente', 'optional', 'suggested');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_close_categories(array[tests.cat('opt9')], now() + interval '5 days')$$, 'P0001', 'pending_suggestions', 'every suggestion needs an answer first');
select admin_review_category(tests.cat('pendiente'), false, null, null);

select throws_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'P0001', 'tiebreak_required', 'a tie needs a choice');
select throws_ok($$select admin_close_categories(null, now() + interval '5 days')$$, 'P0001', 'tiebreak_required', 'no list counts as no choice');
select throws_ok($$select admin_close_categories(array[tests.cat('opt11')], now() + interval '5 days')$$, 'P0001', 'invalid_tiebreak', 'the choice must be among the tied');
select throws_ok($$select admin_close_categories(array[tests.cat('opt9'), tests.cat('opt10')], now() + interval '5 days')$$, 'P0001', 'invalid_tiebreak', 'no more than the open places');
select throws_ok($$select admin_close_categories(array[tests.cat('opt9')], now())$$, 'P0001', 'deadline_in_past', 'the next stage needs a future deadline');
select is((select stage::text from editions), 'categories', 'failed attempts change nothing');

select lives_ok($$select admin_close_categories(array[tests.cat('opt10'), tests.cat('opt10')], now() + interval '5 days')$$, 'a repeated choice counts once and it closes');
select tests.act_as_owner();
select is((select count(*)::int from public.categories where status = 'selected'), 15, 'exactly 15 remain');
select is((select status::text from public.categories where title = 'opt10'), 'selected', 'the chosen one is in');
select is((select string_agg(title, ',' order by title) from public.categories where status = 'discarded'), 'opt11,opt9', 'the rest are discarded');
select is((select status::text from public.categories where title = 'pendiente'), 'rejected', 'rejected ones stay rejected');
select results_eq(
  $$select position from public.categories where status = 'selected' order by position$$,
  'select generate_series(1, 15)', 'positions run from 1 to 15');
select is((select max(position) from public.categories where origin = 'required'), 6, 'required ones go first');
select is((select stage::text from public.editions), 'nominations', 'the edition moves on');
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'P0001', 'wrong_stage', 'it cannot close twice');

-- Fewer than 15: all of them pass
select tests.act_as_owner();
update public.editions set stage = 'categories';
delete from public.categories;
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'P0001', 'no_categories', 'an empty edition cannot move on');
select tests.act_as_owner();
select tests.add_category('sola' || n, 'optional', 1) from generate_series(1, 4) n;
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select outcome, count(*)::int from admin_preview_cut() group by 1', $$values ('in', 4)$$, 'with room to spare there is no tie');

-- 15 required: no place for optional ones
select tests.act_as_owner();
select tests.add_category('req' || n, 'required', 0) from generate_series(1, 15) n;
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select results_eq('select outcome, count(*)::int from admin_preview_cut() group by 1 order by 1', $$values ('in', 15), ('out', 4)$$, 'required ones can fill every place');
select lives_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'and it closes without a tiebreak');

select tests.act_as_owner();
select * from finish();
rollback;
