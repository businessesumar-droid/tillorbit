-- Grants for Supabase's built-in roles. RLS policies decide which ROWS a
-- role may touch; these GRANTs decide whether the role may touch the
-- TABLE at all. Both are required — RLS alone is not enough.
-- Also applies to future tables created in this schema (ALTER DEFAULT
-- PRIVILEGES), so later migrations don't need to repeat this.

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;

grant all on all sequences in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated;

grant execute on all functions in schema public to anon, authenticated, service_role;

alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
  grant all on sequences to service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;

alter default privileges in schema public
  grant execute on functions to anon, authenticated, service_role;
