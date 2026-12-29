-- Rules every migration must respect, including the ones not written yet.
begin;
select plan(4);

select is_empty(
  $$select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity$$,
  'every table has row level security');

select is_empty(
  $$select c.relname, p.privilege from pg_class c
      cross join (values ('insert'), ('update'), ('delete'), ('truncate')) p (privilege)
      cross join (values ('anon'), ('authenticated')) r (role)
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
       and has_table_privilege(r.role, c.oid, p.privilege)$$,
  'nobody writes to a table directly');

select is_empty(
  $$select p.proname from pg_proc p
     where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and has_function_privilege('anon', p.oid, 'execute')
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')$$,
  'signed-out visitors run no functions');

select is_empty(
  $$select p.proname from pg_proc p
     where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prosecdef
       and not coalesce('search_path=""' = any (p.proconfig), false)$$,
  'every security definer function pins its search_path');

select * from finish();
rollback;
