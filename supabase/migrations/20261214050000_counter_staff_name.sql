-- On a shared physical till, more than one staff member may use the
-- same login during a shift. Umar wants to know who was actually on
-- the counter for a given sale, separate from who is logged in.
alter table sales add column counter_staff_name text;

-- create or replace function only works for the exact same parameter
-- signature; adding a new trailing parameter needs an explicit drop
-- of the old 10-arg version first.
drop function if exists complete_sale(uuid, uuid, uuid, uuid, uuid, int, text, jsonb, jsonb, uuid);

create or replace function complete_sale(
  p_store_id uuid,
  p_location_id uuid,
  p_session_id uuid,
  p_cashier_id uuid,
  p_customer_id uuid,
  p_discount_total int,
  p_idempotency_key text,
  p_lines jsonb,
  p_payments jsonb,
  p_approved_by uuid default null,
  p_counter_staff_name text default null
)
returns sales
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale sales;
  v_existing sales;
  v_line jsonb;
  v_payment jsonb;
  v_subtotal int := 0;
  v_paid_total int := 0;
  v_total int;
  v_line_total int;
  v_variant_id uuid;
  v_cost_price int;
begin
  if not has_role(p_store_id, array['owner', 'manager', 'cashier']::store_role[]) then
    raise exception 'not allowed to complete a sale';
  end if;

  select * into v_existing from sales
  where store_id = p_store_id and idempotency_key = p_idempotency_key;
  if found then
    return v_existing;
  end if;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    v_subtotal := v_subtotal
      + (v_line ->> 'qty')::int * (v_line ->> 'unit_price')::int
      - coalesce((v_line ->> 'line_discount')::int, 0);
  end loop;

  for v_payment in select * from jsonb_array_elements(p_payments)
  loop
    v_paid_total := v_paid_total + (v_payment ->> 'amount')::int;
  end loop;

  v_total := v_subtotal - p_discount_total;
  if v_paid_total < v_total then
    raise exception 'paid_total (%) is less than total (%)', v_paid_total, v_total;
  end if;

  insert into sales (
    store_id, location_id, receipt_no, session_id, cashier_id, customer_id,
    subtotal, discount_total, total, paid_total, change_due, approved_by,
    idempotency_key, counter_staff_name
  )
  values (
    p_store_id, p_location_id, generate_receipt_no(p_store_id), p_session_id,
    p_cashier_id, p_customer_id, v_subtotal, p_discount_total, v_total,
    v_paid_total, v_paid_total - v_total, p_approved_by, p_idempotency_key,
    p_counter_staff_name
  )
  returning * into v_sale;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    v_variant_id := (v_line ->> 'variant_id')::uuid;
    v_line_total := (v_line ->> 'qty')::int * (v_line ->> 'unit_price')::int
      - coalesce((v_line ->> 'line_discount')::int, 0);

    select cost_price into v_cost_price from variants where id = v_variant_id;

    insert into sale_lines (
      store_id, sale_id, variant_id, qty, unit_price, line_discount,
      line_total, unit_cost_snapshot
    )
    values (
      p_store_id, v_sale.id, v_variant_id, (v_line ->> 'qty')::int,
      (v_line ->> 'unit_price')::int, coalesce((v_line ->> 'line_discount')::int, 0),
      v_line_total, coalesce(v_cost_price, 0)
    );

    perform apply_stock_movement(
      p_store_id,
      v_variant_id,
      p_location_id,
      -(v_line ->> 'qty')::int,
      'pos_sale'::stock_movement_reason,
      'sale'::stock_ref_type,
      v_sale.id,
      null,
      p_cashier_id,
      p_approved_by
    );
  end loop;

  for v_payment in select * from jsonb_array_elements(p_payments)
  loop
    insert into sale_payments (store_id, sale_id, method, amount, reference)
    values (
      p_store_id,
      v_sale.id,
      (v_payment ->> 'method')::payment_method,
      (v_payment ->> 'amount')::int,
      v_payment ->> 'reference'
    );
  end loop;

  return v_sale;
end;
$$;
