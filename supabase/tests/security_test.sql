begin;
select plan(1);
select has_schema('auth', 'the local Supabase stack is up');
select * from finish();
rollback;
