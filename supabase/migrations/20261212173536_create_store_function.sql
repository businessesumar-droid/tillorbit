-- Creates a store + its default "Main" location + the owner's membership
-- in one transaction (SPEC.md §7 golden rule: multi-step writes are one
-- DB transaction). SECURITY DEFINER is required because, for a brand new
-- store, there is no owner yet to satisfy store_members' own RLS policy
-- (has_role(store_id, 'owner')) — this function bypasses that chicken-
-- and-egg problem, but re-checks is_bbp_admin() itself as a guard.
create or replace function create_store_with_owner(
  p_name text,
  p_short_code text,
  p_owner_user_id uuid
)
returns stores
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store stores;
begin
  if not is_bbp_admin() then
    raise exception 'only a BBP admin can create a store';
  end if;

  insert into stores (name, short_code)
  values (p_name, upper(p_short_code))
  returning * into v_store;

  insert into locations (store_id, name, is_default)
  values (v_store.id, 'Main', true);

  insert into store_members (store_id, user_id, role, active)
  values (v_store.id, p_owner_user_id, 'owner', true);

  return v_store;
end;
$$;
