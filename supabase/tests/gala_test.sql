begin;
select plan(50);
\ir helpers.psql

select tests.create_discord_user('a0000000-0000-0000-0000-000000000001', '1001', 'jefa');
select tests.create_discord_user('a0000000-0000-0000-0000-000000000002', '1002', 'fulano');
insert into public.members (id, display_name, discord_username, user_id, is_admin) values
  ('b0000000-0000-0000-0000-000000000001', 'La Jefa', 'jefa', 'a0000000-0000-0000-0000-000000000001', true),
  ('b0000000-0000-0000-0000-000000000002', 'Fulano', 'fulano', 'a0000000-0000-0000-0000-000000000002', false);
insert into public.members (id, display_name)
select ('b0000000-0000-0000-0000-00000000000' || n)::uuid, 'Persona ' || n from generate_series(3, 7) n;
insert into public.editions (id, year, stage, voting_close_at) values
  ('c0000000-0000-0000-0000-000000000001', 2026, 'voting', now());
-- 1: Persona 3 wins. 2: tie of two. 3: tie of three. 4: nobody voted. A dropped one leaves a gap.
insert into public.categories (id, edition_id, title, title_key, kind, origin, status, position)
select ('d0000000-0000-0000-0000-00000000000' || n)::uuid, 'c0000000-0000-0000-0000-000000000001', 'Cat ' || n, 'cat ' || n, 'person', 'required', 'selected', n * 2
  from generate_series(1, 4) n;
insert into public.categories (id, edition_id, title, title_key, kind, origin, status) values
  ('d0000000-0000-0000-0000-000000000009', 'c0000000-0000-0000-0000-000000000001', 'Fuera', 'fuera', 'person', 'optional', 'discarded');
insert into public.finalists (id, category_id, person_id)
select ('f0000000-0000-0000-0000-0000000000' || c || p)::uuid, ('d0000000-0000-0000-0000-00000000000' || c)::uuid, ('b0000000-0000-0000-0000-00000000000' || p)::uuid
  from generate_series(1, 4) c, generate_series(3, 5) p;
insert into public.votes (category_id, member_id, finalist_id)
select ('d0000000-0000-0000-0000-00000000000' || c)::uuid, ('b0000000-0000-0000-0000-00000000000' || voter)::uuid, ('f0000000-0000-0000-0000-0000000000' || c || p)::uuid
  from (values (1, 1, 3), (1, 2, 3), (1, 6, 4), (2, 1, 3), (2, 2, 4), (3, 1, 3), (3, 2, 4), (3, 6, 5)) v (c, voter, p);
delete from public.gala_videos;
insert into public.gala_videos (stage, youtube_id) values ('gala', 'dQw4w9WgXcQ');

-- Before the gala ------------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok('select admin_start_gala()', 'P0001', 'wrong_stage', 'the vote has to end first');
select throws_ok($$select reveal_winner('d0000000-0000-0000-0000-000000000001')$$, 'P0001', 'wrong_stage', 'no winner during the vote');
select throws_ok('select * from admin_gala()', 'P0001', 'wrong_stage', 'nor a programme');
select admin_close_voting();

-- Only admins ----------------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000002');
select throws_ok('select * from admin_gala()', 'P0001', 'not_admin', 'members do not see the programme');
select throws_ok('select * from admin_gala_state()', 'P0001', 'not_admin', 'nor where it goes');
select throws_ok('select * from admin_gala_videos()', 'P0001', 'not_admin', 'nor the videos');
select throws_ok('select admin_order_awards(array[]::uuid[])', 'P0001', 'not_admin', 'nor order it');
select throws_ok('select admin_start_gala()', 'P0001', 'not_admin', 'nor start it');
select throws_ok('select admin_save_gala_step(1, 0)', 'P0001', 'not_admin', 'nor move it');
select throws_ok($$select reveal_winner('d0000000-0000-0000-0000-000000000001')$$, 'P0001', 'not_admin', 'nor reveal a winner');
select throws_ok('select admin_finish_gala()', 'P0001', 'not_admin', 'nor end it');
select throws_ok('select * from winners', '42501', null, 'the winners cannot be read');
select throws_ok('select * from gala_state', '42501', null, 'nor the state');
select throws_ok('select * from gala_videos', '42501', null, 'nor the links');

-- Getting ready --------------------------------------------------------------------------------
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok('select * from winners', '42501', null, 'not even by an admin');
select results_eq('select title, revealed_at, winner_ids from admin_gala()',
  $$values ('Cat 1', null::timestamptz, null::uuid[]), ('Cat 2', null, null), ('Cat 3', null, null), ('Cat 4', null, null)$$,
  'the programme in order, the same for a tie or an award without votes');
select results_eq('select * from admin_gala_videos()', $$values ('gala'::edition_stage, 'dQw4w9WgXcQ')$$, 'and the videos');
select is_empty('select * from admin_gala_state()', 'it has not started');
select throws_ok($$select reveal_winner('d0000000-0000-0000-0000-000000000001')$$, 'P0001', 'gala_not_started', 'nothing is revealed before');
select throws_ok('select admin_save_gala_step(0, 1)', 'P0001', 'gala_not_started', 'nor moved');
select throws_ok('select admin_finish_gala()', 'P0001', 'gala_not_started', 'nor ended');
select throws_ok($$select admin_order_awards(array['d0000000-0000-0000-0000-000000000001']::uuid[])$$, 'P0001', 'awards_mismatch', 'an order needs every award');
select throws_ok($$select admin_order_awards(array(select 'd0000000-0000-0000-0000-000000000001'::uuid from generate_series(1, 4)))$$, 'P0001', 'awards_mismatch', 'once each');
select throws_ok($$select admin_order_awards(array(select ('d0000000-0000-0000-0000-00000000000' || n)::uuid from unnest(array[1, 2, 3, 9]) n))$$, 'P0001', 'awards_mismatch', 'and no other');
select lives_ok($$select admin_order_awards(array(select ('d0000000-0000-0000-0000-00000000000' || n)::uuid from unnest(array[2, 1, 3, 4]) with ordinality u (n, i) order by i))$$, 'the admin orders them');
select results_eq('select title from admin_gala()', $$values ('Cat 2'), ('Cat 1'), ('Cat 3'), ('Cat 4')$$, 'and that is the order');

-- The show -------------------------------------------------------------------------------------
select lives_ok('select admin_start_gala()', 'starts');
select results_eq('select award, step from admin_gala_state()', 'values (0, 0)', 'at the opening');
select throws_ok($$select admin_order_awards(array(select category_id from admin_gala()))$$, 'P0001', 'gala_started', 'the order is fixed now');
select throws_ok($$select reveal_winner('d0000000-0000-0000-0000-000000000001')$$, 'P0001', 'not_this_award', 'an award cannot be revealed before its turn');
select throws_ok($$select reveal_winner('d0000000-0000-0000-0000-000000000009')$$, 'P0001', 'not_this_award', 'nor one that is not in the gala');
select lives_ok('select admin_save_gala_step(1, 3)', 'on to the first award');
select throws_ok('select admin_save_gala_step(2, 0)', 'P0001', 'award_not_revealed', 'which has to be revealed to go on');
select is(array(select unnest(reveal_winner('d0000000-0000-0000-0000-000000000002')) order by 1),
  array['f0000000-0000-0000-0000-000000000023', 'f0000000-0000-0000-0000-000000000024']::uuid[], 'a tie has two winners');
select tests.act_as_owner();
delete from public.votes where finalist_id = 'f0000000-0000-0000-0000-000000000023';
select tests.act_as('a0000000-0000-0000-0000-000000000001');
select is(cardinality(reveal_winner('d0000000-0000-0000-0000-000000000002')), 2, 'asked again, it says the same whatever happens to the votes');
select is(reveal_winner('d0000000-0000-0000-0000-000000000001'), array['f0000000-0000-0000-0000-000000000013']::uuid[], 'the most voted wins, even if the step was not saved');
select is((select award from admin_gala_state()), 2, 'and the show is now at that award');
select lives_ok('select admin_start_gala()', 'starting twice');
select is((select award from admin_gala_state()), 2, 'does not go back to the opening');
select lives_ok('select admin_save_gala_step(1, 0)', 'going back is fine');
select throws_ok('select admin_save_gala_step(-1, 0)', 'P0001', 'award_not_revealed', 'but not out of the show');
select is(cardinality(reveal_winner('d0000000-0000-0000-0000-000000000003')), 3, 'a tie of three');
select results_eq('select title, revealed_at is not null, cardinality(winner_ids) from admin_gala()',
  $$values ('Cat 2', true, 2), ('Cat 1', true, 1), ('Cat 3', true, 3), ('Cat 4', false, null)$$, 'admins see what was revealed, and nothing of the rest');
select throws_ok('select admin_finish_gala()', 'P0001', 'award_not_revealed', 'it does not end with an award left');
select is(reveal_winner('d0000000-0000-0000-0000-000000000004'), '{}'::uuid[], 'without votes, nobody wins');
select is((select winner_ids from admin_gala() where title = 'Cat 4'), '{}'::uuid[], 'which is not the same as not revealed');
select lives_ok('select admin_save_gala_step(5, 0)', 'on to the closing');
select throws_ok('select admin_save_gala_step(6, 0)', 'P0001', 'award_not_revealed', 'and nothing after it');
select lives_ok('select admin_finish_gala()', 'the end');
select is((select stage::text from editions), 'finished', 'the edition is finished');

select * from finish();
rollback;
