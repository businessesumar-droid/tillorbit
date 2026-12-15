-- "Who's on the counter?" on a shared till started as free text (14
-- Dec). Umar asked for something sturdier: a staff member types their
-- own PIN, the software looks up who they actually are, and shows
-- their real name on the receipt and dashboard — not whatever anyone
-- typed. Unlike check_manager_pin (owner/manager only, for approving
-- discounts), this matches ANY active staff member, since its job is
-- identification, not approval. Shares the same per-store lockout
-- table and rule (5 wrong PINs in 10 minutes locks it for 10 minutes)
-- since it's the same physical terminal being protected.
create or replace function identify_staff_by_pin(p_store_id uuid, p_pin text)
returns table (approved boolean, member_id uuid, full_name text, error text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lockout store_pin_lockouts;
  v_match store_members;
  v_name text;
begin
  if not is_member(p_store_id) then
    return query select false, null::uuid, null::text, 'not_a_member';
    return;
  end if;

  select * into v_lockout from store_pin_lockouts where store_id = p_store_id;

  if v_lockout.locked_until is not null and v_lockout.locked_until > now() then
    return query select false, null::uuid, null::text, 'locked';
    return;
  end if;

  select sm.* into v_match
  from store_members sm
  where sm.store_id = p_store_id
    and sm.active = true
    and sm.pin_hash is not null
    and sm.pin_hash = extensions.crypt(p_pin, sm.pin_hash)
  limit 1;

  if found then
    insert into store_pin_lockouts (store_id, failed_count, first_failed_at, locked_until)
    values (p_store_id, 0, null, null)
    on conflict (store_id) do update
      set failed_count = 0, first_failed_at = null, locked_until = null;

    select p.full_name into v_name from profiles p where p.user_id = v_match.user_id;
    return query select true, v_match.id, coalesce(v_name, 'Staff member'), null::text;
    return;
  end if;

  if v_lockout.store_id is null or v_lockout.first_failed_at is null
     or v_lockout.first_failed_at < now() - interval '10 minutes' then
    insert into store_pin_lockouts (store_id, failed_count, first_failed_at, locked_until)
    values (p_store_id, 1, now(), null)
    on conflict (store_id) do update
      set failed_count = 1, first_failed_at = now(), locked_until = null;
  else
    update store_pin_lockouts
    set failed_count = failed_count + 1,
        locked_until = case when failed_count + 1 >= 5 then now() + interval '10 minutes' else null end
    where store_id = p_store_id;
  end if;

  return query select false, null::uuid, null::text, 'wrong_pin';
end;
$$;
