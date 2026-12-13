-- Level 8 task 8.2 — security review helper. Lists every table in the
-- `public` schema with whether RLS is enabled and how many policies
-- it has, so "RLS on every table" can be checked by a query instead
-- of manually reading every migration file. service_role only (it's
-- a review tool, not something the app calls at runtime).
create or replace function audit_rls_status()
returns table (table_name text, rls_enabled boolean, policy_count bigint)
language sql
security definer
set search_path = public
stable
as $$
  select
    c.relname::text,
    c.relrowsecurity,
    coalesce(p.policy_count, 0)
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  left join (
    select tablename, count(*) as policy_count
    from pg_policies
    where schemaname = 'public'
    group by tablename
  ) p on p.tablename = c.relname
  where n.nspname = 'public' and c.relkind = 'r'
  order by c.relname;
$$;

revoke execute on function audit_rls_status() from public, anon, authenticated;
grant execute on function audit_rls_status() to service_role;
