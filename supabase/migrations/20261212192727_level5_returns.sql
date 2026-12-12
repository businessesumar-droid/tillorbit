-- Level 5 — Returns, exchanges. SPEC.md §4.4, §5.10.
-- "store_credit" is added as a payment method for the exchange flow:
-- the new sale (from an exchange) can be partly or fully paid with the
-- credit from the return, and any unused credit becomes a cash refund.

alter type payment_method add value 'store_credit';

create type return_line_condition as enum ('resellable', 'damaged');

create table returns (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  return_no text not null,
  original_sale_id uuid not null references sales (id),
  reason text not null,
  refund_total int not null default 0 check (refund_total >= 0),
  approved_by uuid references auth.users (id),
  created_by uuid references auth.users (id),
  session_id uuid not null references register_sessions (id),
  exchange_sale_id uuid references sales (id),
  created_at timestamptz not null default now(),
  unique (store_id, return_no)
);

create index returns_store_id_idx on returns (store_id);
create index returns_original_sale_id_idx on returns (original_sale_id);

alter table returns enable row level security;

create policy returns_select on returns
  for select using (is_member(store_id));

create table return_lines (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  return_id uuid not null references returns (id) on delete cascade,
  sale_line_id uuid not null references sale_lines (id),
  variant_id uuid not null references variants (id),
  qty int not null check (qty > 0),
  condition return_line_condition not null,
  refund_amount int not null default 0 check (refund_amount >= 0)
);

create index return_lines_store_id_idx on return_lines (store_id);
create index return_lines_return_id_idx on return_lines (return_id);
create index return_lines_sale_line_id_idx on return_lines (sale_line_id);

alter table return_lines enable row level security;

create policy return_lines_select on return_lines
  for select using (is_member(store_id));

create table return_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  return_id uuid not null references returns (id) on delete cascade,
  method payment_method not null,
  amount int not null check (amount > 0)
);

create index return_payments_store_id_idx on return_payments (store_id);
create index return_payments_return_id_idx on return_payments (return_id);

alter table return_payments enable row level security;

create policy return_payments_select on return_payments
  for select using (is_member(store_id));

-- No INSERT policy on any of these three — only complete_return() below
-- creates them, in one transaction, same pattern as complete_sale().

create or replace function generate_return_no(p_store_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_short_code text;
  v_seq bigint;
begin
  if not is_member(p_store_id) then
    raise exception 'not a member of this store';
  end if;

  update stores
  set return_next_seq = return_next_seq + 1
  where id = p_store_id
  returning short_code, return_next_seq - 1 into v_short_code, v_seq;

  return v_short_code || '-R' || lpad(v_seq::text, 6, '0');
end;
$$;

-- ---------------------------------------------------------------------
-- complete_return — return + lines + payments + restock (resellable
-- only) in one transaction. Validates: cannot return more than sold
-- minus already returned, and refund cannot exceed what was paid.
-- p_lines: [{sale_line_id, variant_id, qty, condition, refund_amount}]
-- p_payments: [{method, amount}] (empty for an exchange with no cash
-- refund yet — see complete_exchange_sale()).
-- ---------------------------------------------------------------------
create or replace function complete_return(
  p_store_id uuid,
  p_original_sale_id uuid,
  p_session_id uuid,
  p_location_id uuid,
  p_reason text,
  p_lines jsonb,
  p_payments jsonb,
  p_created_by uuid,
  p_approved_by uuid default null
)
returns returns
language plpgsql
security definer
set search_path = public
as $$
declare
  v_return returns;
  v_line jsonb;
  v_payment jsonb;
  v_sale_line_id uuid;
  v_variant_id uuid;
  v_qty int;
  v_condition text;
  v_refund_amount int;
  v_already_sold int;
  v_already_returned int;
  v_refund_total int := 0;
  v_already_refunded int;
  v_paid_total int;
begin
  if not has_role(p_store_id, array['owner', 'manager', 'cashier']::store_role[]) then
    raise exception 'not allowed to process a return';
  end if;

  select paid_total into v_paid_total from sales where id = p_original_sale_id;

  select coalesce(sum(refund_total), 0) into v_already_refunded
  from returns where original_sale_id = p_original_sale_id;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    v_refund_total := v_refund_total + coalesce((v_line ->> 'refund_amount')::int, 0);
  end loop;

  if v_already_refunded + v_refund_total > v_paid_total then
    raise exception 'refund total (%) exceeds what was paid (%)',
      v_already_refunded + v_refund_total, v_paid_total;
  end if;

  insert into returns (
    store_id, return_no, original_sale_id, reason, refund_total,
    approved_by, created_by, session_id
  )
  values (
    p_store_id, generate_return_no(p_store_id), p_original_sale_id, p_reason,
    v_refund_total, p_approved_by, p_created_by, p_session_id
  )
  returning * into v_return;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    v_sale_line_id := (v_line ->> 'sale_line_id')::uuid;
    v_variant_id := (v_line ->> 'variant_id')::uuid;
    v_qty := (v_line ->> 'qty')::int;
    v_condition := v_line ->> 'condition';
    v_refund_amount := coalesce((v_line ->> 'refund_amount')::int, 0);

    select qty into v_already_sold from sale_lines where id = v_sale_line_id;
    select coalesce(sum(qty), 0) into v_already_returned
    from return_lines where sale_line_id = v_sale_line_id;

    if v_already_returned + v_qty > v_already_sold then
      raise exception 'return qty (%) exceeds remaining sold qty (%)',
        v_already_returned + v_qty, v_already_sold - v_already_returned;
    end if;

    insert into return_lines (
      store_id, return_id, sale_line_id, variant_id, qty, condition, refund_amount
    )
    values (
      p_store_id, v_return.id, v_sale_line_id, v_variant_id, v_qty,
      v_condition::return_line_condition, v_refund_amount
    );

    if v_condition = 'resellable' then
      perform apply_stock_movement(
        p_store_id, v_variant_id, p_location_id, v_qty,
        'pos_return_resellable'::stock_movement_reason, 'return'::stock_ref_type,
        v_return.id, null, p_created_by, p_approved_by
      );
    end if;
  end loop;

  for v_payment in select * from jsonb_array_elements(p_payments)
  loop
    insert into return_payments (store_id, return_id, method, amount)
    values (
      p_store_id, v_return.id,
      (v_payment ->> 'method')::payment_method,
      (v_payment ->> 'amount')::int
    );
  end loop;

  return v_return;
end;
$$;

-- ---------------------------------------------------------------------
-- complete_exchange_sale — wraps complete_sale() for an exchange: the
-- new sale may use some of the return's credit as a "store_credit"
-- payment; any credit left unused becomes a cash refund on the return.
-- ---------------------------------------------------------------------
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
  p_approved_by uuid default null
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
    p_discount_total, p_idempotency_key, p_lines, p_payments, p_approved_by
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
