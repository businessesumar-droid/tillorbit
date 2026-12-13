-- Level 7 task 7.6 — status rules' side effects (SPEC §8.2): stock
-- movements (restock once on cancel before with_courier; restock on a
-- resellable return_received) and customer counters (delivered /
-- returned / cancelled-after-confirm="refused"). Centralized here, in
-- set_online_order_status itself, rather than in each TypeScript
-- caller (webhook cancel, single status button, bulk change, owner
-- override) so every caller gets the same side effects for free.

create or replace function set_online_order_status(
  p_order_id uuid,
  p_to_status online_order_status,
  p_changed_by uuid,
  p_note text default '',
  p_override boolean default false,
  p_return_received boolean default null,
  p_return_condition return_line_condition default null
)
returns online_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order online_orders;
  v_allowed boolean;
  v_old_status online_order_status;
  v_location_id uuid;
  v_line record;
begin
  select * into v_order from online_orders where id = p_order_id for update;
  if v_order is null then
    raise exception 'order not found';
  end if;
  if not is_member(v_order.store_id) then
    raise exception 'not a member of this store';
  end if;

  v_old_status := v_order.status;

  v_allowed := case v_old_status
    when 'pending' then p_to_status in ('confirmed', 'cancelled', 'duplicate', 'fake')
    when 'duplicate' then p_to_status in ('pending', 'cancelled')
    when 'fake' then p_to_status in ('pending', 'cancelled')
    when 'confirmed' then p_to_status in ('ready_for_pickup', 'cancelled')
    when 'ready_for_pickup' then p_to_status in ('with_courier', 'cancelled')
    when 'with_courier' then p_to_status in ('delivered', 'returned')
    when 'delivered' then p_to_status in ('returned')
    when 'returned' then p_to_status in ('return_received')
    else false
  end;

  if not v_allowed and not p_override then
    raise exception 'status change from % to % is not allowed', v_old_status, p_to_status;
  end if;

  if p_override and not v_allowed then
    if p_note = '' or p_note is null then
      raise exception 'a note is required to override a status change';
    end if;
    insert into audit_log (store_id, user_id, action, entity, entity_id, before, after)
    values (
      v_order.store_id, p_changed_by, 'status_override', 'online_order', p_order_id,
      jsonb_build_object('status', v_old_status),
      jsonb_build_object('status', p_to_status, 'note', p_note)
    );
  end if;

  update online_orders
  set status = p_to_status,
      status_changed_at = now(),
      return_received = coalesce(p_return_received, online_orders.return_received),
      return_condition = coalesce(p_return_condition, online_orders.return_condition)
  where id = p_order_id
  returning * into v_order;

  insert into order_status_history (store_id, order_id, from_status, to_status, changed_by, note)
  values (v_order.store_id, p_order_id, v_old_status, p_to_status, p_changed_by, coalesce(p_note, ''));

  select id into v_location_id
  from locations
  where store_id = v_order.store_id and is_default = true;

  -- Restock once: cancelling before the item ever left with a courier.
  if p_to_status = 'cancelled'
     and v_old_status in ('pending', 'confirmed', 'ready_for_pickup', 'duplicate', 'fake')
     and v_location_id is not null
  then
    for v_line in
      select variant_id, qty from online_order_lines
      where order_id = p_order_id and variant_id is not null
    loop
      perform apply_stock_movement(
        v_order.store_id, v_line.variant_id, v_location_id, v_line.qty,
        'online_cancel_restock', 'online_order', p_order_id,
        'Order cancelled', p_changed_by
      );
    end loop;
  end if;

  -- A resellable return that was actually received goes back on the shelf.
  if p_to_status = 'return_received'
     and p_return_received = true
     and p_return_condition = 'resellable'
     and v_location_id is not null
  then
    for v_line in
      select variant_id, qty from online_order_lines
      where order_id = p_order_id and variant_id is not null
    loop
      perform apply_stock_movement(
        v_order.store_id, v_line.variant_id, v_location_id, v_line.qty,
        'online_return_restock', 'online_order', p_order_id,
        'Return received, resellable', p_changed_by
      );
    end loop;
  end if;

  -- Customer counters (SPEC §8.2): delivered / returned / cancelled-after-confirm ("refused").
  if v_order.customer_id is not null then
    if p_to_status = 'delivered' then
      update customers set delivered_count = delivered_count + 1 where id = v_order.customer_id;
    elsif p_to_status = 'returned' then
      update customers set returned_count = returned_count + 1 where id = v_order.customer_id;
    elsif p_to_status = 'cancelled' and v_old_status in ('confirmed', 'ready_for_pickup') then
      update customers set refused_count = refused_count + 1 where id = v_order.customer_id;
    end if;
  end if;

  return v_order;
end;
$$;

