-- Level 1 — RLS policies + helper functions (SPEC.md §3, §2.2).
-- Helper functions are SECURITY DEFINER so they can read store_members
-- without recursively triggering store_members' own RLS policies.

-- ---------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------
create or replace function is_bbp_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select is_bbp_admin from profiles where user_id = auth.uid()),
    false
  );
$$;

create or replace function is_member(p_store_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    is_bbp_admin()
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
    is_bbp_admin()
    or exists (
      select 1 from store_members
      where store_id = p_store_id
        and user_id = auth.uid()
        and active = true
        and role = any(p_roles)
    );
$$;

-- ---------------------------------------------------------------------
-- stores
-- ---------------------------------------------------------------------
create policy stores_select on stores
  for select
  using (is_member(id));

create policy stores_insert on stores
  for insert
  with check (is_bbp_admin());

create policy stores_update on stores
  for update
  using (has_role(id, array['owner']::store_role[]) or is_bbp_admin())
  with check (has_role(id, array['owner']::store_role[]) or is_bbp_admin());

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
-- A user can see their own profile, an bbp_admin can see all, and
-- members can see the names of people who share a store with them
-- (needed to show cashier/approver names on receipts, history, etc.).
create policy profiles_select on profiles
  for select
  using (
    user_id = auth.uid()
    or is_bbp_admin()
    or exists (
      select 1
      from store_members mine
      join store_members theirs on theirs.store_id = mine.store_id
      where mine.user_id = auth.uid()
        and mine.active = true
        and theirs.user_id = profiles.user_id
        and theirs.active = true
    )
  );

create policy profiles_update_own on profiles
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- No insert policy: rows are created only by the handle_new_user()
-- trigger (SECURITY DEFINER), not directly by users.

-- ---------------------------------------------------------------------
-- store_members
-- ---------------------------------------------------------------------
-- Only the owner (or bbp_admin) manages the member list; a user can
-- always see their own membership rows.
create policy store_members_select on store_members
  for select
  using (
    user_id = auth.uid()
    or has_role(store_id, array['owner']::store_role[])
    or is_bbp_admin()
  );

create policy store_members_insert on store_members
  for insert
  with check (has_role(store_id, array['owner']::store_role[]) or is_bbp_admin());

create policy store_members_update on store_members
  for update
  using (has_role(store_id, array['owner']::store_role[]) or is_bbp_admin())
  with check (has_role(store_id, array['owner']::store_role[]) or is_bbp_admin());

-- ---------------------------------------------------------------------
-- locations
-- ---------------------------------------------------------------------
create policy locations_select on locations
  for select
  using (is_member(store_id));

create policy locations_insert on locations
  for insert
  with check (
    has_role(store_id, array['owner', 'manager']::store_role[])
    or is_bbp_admin()
  );

create policy locations_update on locations
  for update
  using (
    has_role(store_id, array['owner', 'manager']::store_role[])
    or is_bbp_admin()
  )
  with check (
    has_role(store_id, array['owner', 'manager']::store_role[])
    or is_bbp_admin()
  );

-- ---------------------------------------------------------------------
-- audit_log (append only — no update/delete policy for anyone)
-- ---------------------------------------------------------------------
create policy audit_log_select on audit_log
  for select
  using (
    has_role(store_id, array['owner', 'manager']::store_role[])
    or is_bbp_admin()
  );

create policy audit_log_insert on audit_log
  for insert
  with check (is_member(store_id));
