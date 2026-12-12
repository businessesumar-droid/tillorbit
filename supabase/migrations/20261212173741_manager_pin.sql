-- Manager PIN hashing + check + lockout (SPEC.md §2.2).
-- Lockout is tracked per store (one PIN entry box per terminal/session
-- in v1 — there is no separate "terminal" entity in the data model),
-- not per individual manager: 5 wrong PIN attempts in 10 minutes locks
-- PIN entry for that store for 10 minutes.

create table store_pin_lockouts (
  store_id uuid primary key references stores (id) on delete cascade,
  failed_count int not null default 0,
  first_failed_at timestamptz,
  locked_until timestamptz
);

alter table store_pin_lockouts enable row level security;

create policy store_pin_lockouts_select on store_pin_lockouts
  for select
  using (is_member(store_id));

-- Hashes a raw PIN with bcrypt. Pure function (no table access), safe for
-- any authenticated user to call — the result is only useful combined
-- with a store_members update, which is already RLS-protected.
create or replace function hash_pin(p_pin text)
returns text
language sql
stable
as $$
  select extensions.crypt(p_pin, extensions.gen_salt('bf'));
$$;

-- Checks a PIN against every active owner/manager PIN in a store.
-- Returns whether it matched and, if so, which member approved it.
-- SECURITY DEFINER so it can compare PIN hashes across store_members
-- rows the caller (often a cashier) cannot otherwise SELECT, and so it
-- can read/write the shared lockout row.
create or replace function check_manager_pin(p_store_id uuid, p_pin text)
returns table (approved boolean, approver_member_id uuid, error text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lockout store_pin_lockouts;
  v_match store_members;
begin
  if not is_member(p_store_id) then
    return query select false, null::uuid, 'not_a_member';
    return;
  end if;

  select * into v_lockout from store_pin_lockouts where store_id = p_store_id;

  if v_lockout.locked_until is not null and v_lockout.locked_until > now() then
    return query select false, null::uuid, 'locked';
    return;
  end if;

  select sm.* into v_match
  from store_members sm
  where sm.store_id = p_store_id
    and sm.active = true
    and sm.role in ('owner', 'manager')
    and sm.pin_hash is not null
    and sm.pin_hash = extensions.crypt(p_pin, sm.pin_hash)
  limit 1;

  if found then
    insert into store_pin_lockouts (store_id, failed_count, first_failed_at, locked_until)
    values (p_store_id, 0, null, null)
    on conflict (store_id) do update
      set failed_count = 0, first_failed_at = null, locked_until = null;

    return query select true, v_match.id, null::text;
    return;
  end if;

  -- Wrong PIN: count it, resetting the 10-minute window if it had expired.
  if v_lockout.store_id is null or v_lockout.first_failed_at is null
     or v_lockout.first_failed_at < now() - interval '10 minutes' then
    insert into store_pin_lockouts (store_id, failed_count, first_failed_at, locked_until)
    values (p_store_id, 1, now(), null)
    on conflict (store_id) do update
      set failed_count = 1, first_failed_at = now(), locked_until = null;
  else
    update store_pin_lockouts
    set failed_count = failed_count + 1,
        locked_until = case
          when failed_count + 1 >= 5 then now() + interval '10 minutes'
          else null
        end
    where store_id = p_store_id;
  end if;

  return query select false, null::uuid, 'wrong_pin';
end;
$$;
