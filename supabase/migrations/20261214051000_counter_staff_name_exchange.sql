-- Same counter-staff-name field, for exchanges (complete_exchange_sale
-- wraps complete_sale, see 20261214050000_counter_staff_name.sql).
drop function if exists complete_exchange_sale(uuid, uuid, uuid, uuid, uuid, int, text, jsonb, jsonb, uuid);

create or replace function complete_exchange_sale(
  p_store_id uuid,
  p_return_id uuid,
  p_location_id uuid,
  p_session_id uuid,
  p_cashier_id uuid,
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
  v_return returns;
  v_credit_used int := 0;
  v_payment jsonb;
  v_unused_credit int;
begin
  select * into v_return from returns where id = p_return_id and store_id = p_store_id;
  if not found then
    raise exception 'return not found';
  end if;
  if v_return.exchange_sale_id is not null then
    raise exception 'this return is already linked to an exchange sale';
  end if;

  for v_payment in select * from jsonb_array_elements(p_payments)
  loop
    if (v_payment ->> 'method') = 'store_credit' then
      v_credit_used := v_credit_used + (v_payment ->> 'amount')::int;
    end if;
  end loop;

  if v_credit_used > v_return.refund_total then
    raise exception 'store credit used (%) exceeds available credit (%)',
      v_credit_used, v_return.refund_total;
  end if;

  v_sale := complete_sale(
    p_store_id, p_location_id, p_session_id, p_cashier_id, null,
    p_discount_total, p_idempotency_key, p_lines, p_payments, p_approved_by,
    p_counter_staff_name
  );

  update returns set exchange_sale_id = v_sale.id where id = p_return_id;

  v_unused_credit := v_return.refund_total - v_credit_used;
  if v_unused_credit > 0 then
    insert into return_payments (store_id, return_id, method, amount)
    values (p_store_id, p_return_id, 'cash', v_unused_credit);
  end if;

  return v_sale;
end;
$$;
