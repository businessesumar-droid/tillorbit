-- is_member()/has_role() guard functions were written assuming a real
-- user JWT (auth.uid()), so calls made with the service_role key (our
-- own backend/admin code, webhooks, scheduled jobs — all already
-- bypass table RLS) were failing their internal guard checks with
-- "not a member of this store". Service role should bypass these the
-- same way it already bypasses RLS.
create or replace function is_member(p_store_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    auth.role() = 'service_role'
    or is_bbp_admin()
    or exists (
      select 1 from store_members
      where store_id = p_store_id
        and user_id = auth.uid()
        and active = true
    );
$$;

create or replace function has_role(p_store_id uuid, p_roles store_role[])
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    auth.role() = 'service_role'
    or is_bbp_admin()
    or exists (
      select 1 from store_members
      where store_id = p_store_id
        and user_id = auth.uid()
        and active = true
        and role = any(p_roles)
    );
$$;
