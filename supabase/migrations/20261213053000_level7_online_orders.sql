-- Level 7 — Online orders. SPEC.md §4.5, §8.

create type online_order_status as enum (
  'pending',
  'confirmed',
  'ready_for_pickup',
  'with_courier',
  'delivered',
  'returned',
  'return_received',
  'duplicate',
  'fake',
  'cancelled'
);

create type online_order_payment_type as enum ('cod', 'prepaid');

-- ---------------------------------------------------------------------
-- customers
-- ---------------------------------------------------------------------
create table customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  name text not null default '',
  phone_normalized text not null,
  phone_raw text not null default '',
  city text not null default '',
  address text not null default '',
  orders_count int not null default 0,
  delivered_count int not null default 0,
  returned_count int not null default 0,
  refused_count int not null default 0,
  blacklisted boolean not null default false,
  blacklist_reason text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, phone_normalized)
);

create index customers_store_id_idx on customers (store_id);

create trigger customers_set_updated_at
  before update on customers
  for each row execute function set_updated_at();

alter table customers enable row level security;

create policy customers_select on customers
  for select using (is_member(store_id));

create policy customers_insert on customers
  for insert with check (has_role(store_id, array['owner', 'manager', 'order_agent']::store_role[]));

create policy customers_update on customers
  for update using (has_role(store_id, array['owner', 'manager', 'order_agent']::store_role[]));

-- ---------------------------------------------------------------------
-- online_orders
-- ---------------------------------------------------------------------
create table online_orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  source text not null default 'shopify',
  shopify_order_id text not null,
  order_number text not null default '',
  customer_id uuid references customers (id),
  customer_name text not null default '',
  phone_raw text not null default '',
  phone_normalized text,
  address text not null default '',
  city text not null default '',
  payment_type online_order_payment_type not null default 'cod',
  subtotal int not null default 0,
  shipping int not null default 0,
  discount int not null default 0,
  total int not null default 0,
  status online_order_status not null default 'pending',
  fake_score int not null default 0,
  fake_reasons jsonb not null default '[]'::jsonb,
  duplicate_of uuid references online_orders (id),
  stock_problem boolean not null default false,
  courier text,
  tracking_no text,
  return_received boolean,
  return_condition return_line_condition,
  notes text not null default '',
  status_changed_at timestamptz not null default now(),
  shopify_created_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, shopify_order_id)
);

create index online_orders_store_id_idx on online_orders (store_id);
create index online_orders_status_idx on online_orders (store_id, status);
create index online_orders_customer_id_idx on online_orders (customer_id);
create index online_orders_phone_normalized_idx on online_orders (store_id, phone_normalized);

create trigger online_orders_set_updated_at
  before update on online_orders
  for each row execute function set_updated_at();

alter table online_orders enable row level security;

create policy online_orders_select on online_orders
  for select using (is_member(store_id));

-- Orders are only ever written by the webhook handler (admin/service_role
-- client, no user session) or by status-change server actions that use
-- the status_history-writing function below — never by a raw update from
-- an ordinary authenticated request.

-- ---------------------------------------------------------------------
-- online_order_lines
-- ---------------------------------------------------------------------
create table online_order_lines (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  order_id uuid not null references online_orders (id) on delete cascade,
  variant_id uuid references variants (id),
  shopify_line_item_id text not null,
  sku text not null default '',
  title text not null default '',
  qty int not null check (qty > 0),
  unit_price int not null default 0
);

create index online_order_lines_store_id_idx on online_order_lines (store_id);
create index online_order_lines_order_id_idx on online_order_lines (order_id);

alter table online_order_lines enable row level security;

create policy online_order_lines_select on online_order_lines
  for select using (is_member(store_id));

-- ---------------------------------------------------------------------
-- order_status_history
-- ---------------------------------------------------------------------
create table order_status_history (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  order_id uuid not null references online_orders (id) on delete cascade,
  from_status online_order_status,
  to_status online_order_status not null,
  changed_by uuid references auth.users (id),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index order_status_history_store_id_idx on order_status_history (store_id);
create index order_status_history_order_id_idx on order_status_history (order_id);

alter table order_status_history enable row level security;

create policy order_status_history_select on order_status_history
  for select using (is_member(store_id));

-- ---------------------------------------------------------------------
-- set_online_order_status — the only way an order's status changes.
-- Validates the §8.2 transition table (unless p_override is true, which
-- requires a note and writes an audit_log row), writes
-- order_status_history, and sets status_changed_at. Stock effects and
-- customer counters are applied by the caller in the same transaction
-- (server action / webhook handler), since they depend on order lines
-- and are built in later 7.x tasks.
-- ---------------------------------------------------------------------
create or replace function set_online_order_status(
  p_order_id uuid,
  p_to_status online_order_status,
  p_changed_by uuid,
  p_note text default '',
  p_override boolean default false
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
begin
  select * into v_order from online_orders where id = p_order_id for update;
  if v_order is null then
    raise exception 'order not found';
  end if;
  if not is_member(v_order.store_id) then
    raise exception 'not a member of this store';
  end if;

  v_old_status := v_order.status;

  v_allowed := case v_order.status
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
    raise exception 'status change from % to % is not allowed', v_order.status, p_to_status;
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
  set status = p_to_status, status_changed_at = now()
  where id = p_order_id
  returning * into v_order;

  insert into order_status_history (store_id, order_id, from_status, to_status, changed_by, note)
  values (v_order.store_id, p_order_id, v_old_status, p_to_status, p_changed_by, coalesce(p_note, ''));

  return v_order;
end;
$$;
