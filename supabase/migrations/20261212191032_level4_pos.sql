-- Level 4 — POS. SPEC.md §4.4.
-- customer_id is added now (nullable, no FK yet) because the
-- `customers` table doesn't exist until Level 7 — the FK constraint is
-- added there once it does.

create type register_session_status as enum ('open', 'closed');
create type cash_movement_type as enum ('in', 'out');
create type payment_method as enum (
  'cash', 'card', 'bank_transfer', 'jazzcash', 'easypaisa', 'other'
);

-- ---------------------------------------------------------------------
-- register_sessions — one open session per user per store at a time.
-- ---------------------------------------------------------------------
create table register_sessions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  location_id uuid not null references locations (id) on delete cascade,
  opened_by uuid not null references auth.users (id),
  opened_at timestamptz not null default now(),
  opening_cash int not null default 0 check (opening_cash >= 0),
  closed_by uuid references auth.users (id),
  closed_at timestamptz,
  expected_cash int,
  counted_cash int,
  difference int,
  note text,
  status register_session_status not null default 'open'
);

create index register_sessions_store_id_idx on register_sessions (store_id);

create unique index register_sessions_one_open_per_user
  on register_sessions (store_id, opened_by)
  where status = 'open';

alter table register_sessions enable row level security;

create policy register_sessions_select on register_sessions
  for select using (is_member(store_id));

create policy register_sessions_insert on register_sessions
  for insert with check (
    opened_by = auth.uid()
    and has_role(store_id, array['owner', 'manager', 'cashier']::store_role[])
  );

create policy register_sessions_update on register_sessions
  for update
  using (has_role(store_id, array['owner', 'manager', 'cashier']::store_role[]))
  with check (has_role(store_id, array['owner', 'manager', 'cashier']::store_role[]));

-- ---------------------------------------------------------------------
-- cash_movements
-- ---------------------------------------------------------------------
create table cash_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  session_id uuid not null references register_sessions (id) on delete cascade,
  type cash_movement_type not null,
  amount int not null check (amount > 0),
  reason text not null,
  created_by uuid references auth.users (id),
  approved_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index cash_movements_store_id_idx on cash_movements (store_id);
create index cash_movements_session_id_idx on cash_movements (session_id);

alter table cash_movements enable row level security;

create policy cash_movements_select on cash_movements
  for select using (is_member(store_id));

create policy cash_movements_insert on cash_movements
  for insert with check (has_role(store_id, array['owner', 'manager', 'cashier']::store_role[]));

-- ---------------------------------------------------------------------
-- sales / sale_lines / sale_payments — no INSERT policy for any of
-- these: they are only ever created together by complete_sale(),
-- matching the golden rule that every multi-step write is one
-- transaction (and stock movements only happen via apply_stock_movement).
-- ---------------------------------------------------------------------
create table sales (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  location_id uuid not null references locations (id) on delete cascade,
  receipt_no text not null,
  session_id uuid not null references register_sessions (id),
  cashier_id uuid not null references auth.users (id),
  customer_id uuid,
  subtotal int not null,
  discount_total int not null default 0,
  total int not null,
  paid_total int not null,
  change_due int not null default 0,
  status text not null default 'completed',
  fbr_invoice_no text,
  approved_by uuid references auth.users (id),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (store_id, receipt_no),
  unique (store_id, idempotency_key)
);

create index sales_store_id_idx on sales (store_id);
create index sales_session_id_idx on sales (session_id);

alter table sales enable row level security;

create policy sales_select on sales
  for select using (is_member(store_id));

create table sale_lines (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  sale_id uuid not null references sales (id) on delete cascade,
  variant_id uuid not null references variants (id),
  qty int not null check (qty > 0),
  unit_price int not null check (unit_price >= 0),
  line_discount int not null default 0 check (line_discount >= 0),
  line_total int not null,
  unit_cost_snapshot int not null default 0
);

create index sale_lines_store_id_idx on sale_lines (store_id);
create index sale_lines_sale_id_idx on sale_lines (sale_id);

alter table sale_lines enable row level security;

create policy sale_lines_select on sale_lines
  for select using (is_member(store_id));

create table sale_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  sale_id uuid not null references sales (id) on delete cascade,
  method payment_method not null,
  amount int not null check (amount > 0),
  reference text
);

create index sale_payments_store_id_idx on sale_payments (store_id);
create index sale_payments_sale_id_idx on sale_payments (sale_id);

alter table sale_payments enable row level security;

create policy sale_payments_select on sale_payments
  for select using (is_member(store_id));

-- ---------------------------------------------------------------------
-- held_bills — the ONE deletable table (resumed or discarded).
-- ---------------------------------------------------------------------
create table held_bills (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  created_by uuid references auth.users (id),
  label text,
  cart_json jsonb not null,
  created_at timestamptz not null default now()
);

create index held_bills_store_id_idx on held_bills (store_id);

alter table held_bills enable row level security;

create policy held_bills_select on held_bills
  for select using (is_member(store_id));

create policy held_bills_insert on held_bills
  for insert with check (has_role(store_id, array['owner', 'manager', 'cashier']::store_role[]));

create policy held_bills_delete on held_bills
  for delete using (has_role(store_id, array['owner', 'manager', 'cashier']::store_role[]));

-- ---------------------------------------------------------------------
-- Receipt number: short_code + "-" + 6-digit sequence (e.g. BZR-000001).
-- ---------------------------------------------------------------------
create or replace function generate_receipt_no(p_store_id uuid)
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
  set receipt_next_seq = receipt_next_seq + 1
  where id = p_store_id
  returning short_code, receipt_next_seq - 1 into v_short_code, v_seq;

  return v_short_code || '-' || lpad(v_seq::text, 6, '0');
end;
$$;

-- ---------------------------------------------------------------------
-- complete_sale — sale + lines + payments + one pos_sale movement per
-- line + receipt number, all in one transaction. p_idempotency_key lets
-- a retried submit (double-click, refresh mid-request) return the same
-- sale instead of creating a duplicate (SPEC.md edge case 20).
-- p_lines: [{variant_id, qty, unit_price, line_discount}]
-- p_payments: [{method, amount, reference}]
-- ---------------------------------------------------------------------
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
  p_approved_by uuid default null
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
    idempotency_key
  )
  values (
    p_store_id, p_location_id, generate_receipt_no(p_store_id), p_session_id,
    p_cashier_id, p_customer_id, v_subtotal, p_discount_total, v_total,
    v_paid_total, v_paid_total - v_total, p_approved_by, p_idempotency_key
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
