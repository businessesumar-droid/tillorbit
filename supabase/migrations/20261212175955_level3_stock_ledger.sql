-- Level 3 — Stock ledger. SPEC.md §4.3, §6.
-- Golden rule: on_hand changes ONLY through apply_stock_movement().
-- There is no INSERT/UPDATE policy on stock_levels or stock_movements
-- for normal roles — the only way in is the SECURITY DEFINER function,
-- which locks the row (SELECT ... FOR UPDATE) so concurrent sales never
-- race each other.

create type stock_movement_reason as enum (
  'stock_in',
  'pos_sale',
  'pos_return_resellable',
  'online_sale',
  'online_cancel_restock',
  'online_return_restock',
  'adjust_damage',
  'adjust_lost',
  'adjust_count',
  'adjust_other',
  'initial_import'
);

create type stock_ref_type as enum (
  'sale', 'return', 'online_order', 'stock_in', 'adjustment', 'import'
);

-- Used to generate stock_in_batches.batch_no the same way SKUs are
-- generated (short_code + sequence) — not in the original §4.1 column
-- list, added here since batch_no needs a source of numbers.
alter table stores add column stock_in_next_seq bigint not null default 1;

-- ---------------------------------------------------------------------
-- stock_levels — one row per (variant, location). PK matches SPEC.md.
-- ---------------------------------------------------------------------
create table stock_levels (
  store_id uuid not null references stores (id) on delete cascade,
  variant_id uuid not null references variants (id) on delete cascade,
  location_id uuid not null references locations (id) on delete cascade,
  on_hand int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (variant_id, location_id)
);

create index stock_levels_store_id_idx on stock_levels (store_id);

alter table stock_levels enable row level security;

create policy stock_levels_select on stock_levels
  for select using (is_member(store_id));

-- ---------------------------------------------------------------------
-- stock_movements — append-only ledger. on_hand = sum of these.
-- ---------------------------------------------------------------------
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  variant_id uuid not null references variants (id) on delete cascade,
  location_id uuid not null references locations (id) on delete cascade,
  qty_change int not null check (qty_change <> 0),
  reason stock_movement_reason not null,
  ref_type stock_ref_type not null,
  ref_id uuid,
  note text,
  created_by uuid references auth.users (id),
  approved_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index stock_movements_store_id_idx on stock_movements (store_id);
create index stock_movements_variant_location_idx
  on stock_movements (variant_id, location_id, created_at);

alter table stock_movements enable row level security;

create policy stock_movements_select on stock_movements
  for select using (is_member(store_id));

-- ---------------------------------------------------------------------
-- stock_in_batches / stock_in_lines
-- ---------------------------------------------------------------------
create table stock_in_batches (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  batch_no text not null,
  supplier_name text,
  note text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  unique (store_id, batch_no)
);

create index stock_in_batches_store_id_idx on stock_in_batches (store_id);

alter table stock_in_batches enable row level security;

create policy stock_in_batches_select on stock_in_batches
  for select using (is_member(store_id));

create table stock_in_lines (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references stock_in_batches (id) on delete cascade,
  store_id uuid not null references stores (id) on delete cascade,
  variant_id uuid not null references variants (id) on delete cascade,
  qty int not null check (qty > 0),
  cost_price int not null check (cost_price >= 0),
  created_at timestamptz not null default now()
);

create index stock_in_lines_batch_id_idx on stock_in_lines (batch_id);
create index stock_in_lines_store_id_idx on stock_in_lines (store_id);

alter table stock_in_lines enable row level security;

create policy stock_in_lines_select on stock_in_lines
  for select using (is_member(store_id));

-- Neither stock_in_batches nor stock_in_lines get INSERT policies for
-- direct client writes — they are only ever created together, inside
-- create_stock_in_batch() below, in one transaction.

-- ---------------------------------------------------------------------
-- apply_stock_movement — the ONLY way on_hand ever changes.
-- ---------------------------------------------------------------------
create or replace function apply_stock_movement(
  p_store_id uuid,
  p_variant_id uuid,
  p_location_id uuid,
  p_qty_change int,
  p_reason stock_movement_reason,
  p_ref_type stock_ref_type,
  p_ref_id uuid,
  p_note text,
  p_created_by uuid,
  p_approved_by uuid default null
)
returns stock_movements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_on_hand int;
  v_movement stock_movements;
begin
  if not is_member(p_store_id) then
    raise exception 'not a member of this store';
  end if;
  if p_qty_change = 0 then
    raise exception 'qty_change cannot be 0';
  end if;

  insert into stock_levels (store_id, variant_id, location_id, on_hand)
  values (p_store_id, p_variant_id, p_location_id, 0)
  on conflict (variant_id, location_id) do nothing;

  -- Row lock: a second concurrent call for the same variant+location
  -- blocks here until this transaction commits, so totals never race.
  select on_hand into v_on_hand
  from stock_levels
  where variant_id = p_variant_id and location_id = p_location_id
  for update;

  update stock_levels
  set on_hand = v_on_hand + p_qty_change, updated_at = now()
  where variant_id = p_variant_id and location_id = p_location_id;

  insert into stock_movements (
    store_id, variant_id, location_id, qty_change, reason, ref_type,
    ref_id, note, created_by, approved_by
  )
  values (
    p_store_id, p_variant_id, p_location_id, p_qty_change, p_reason,
    p_ref_type, p_ref_id, p_note, p_created_by, p_approved_by
  )
  returning * into v_movement;

  return v_movement;
end;
$$;

-- ---------------------------------------------------------------------
-- Stock-in batch number: short_code + "-SI" + 6-digit sequence.
-- ---------------------------------------------------------------------
create or replace function generate_stock_in_batch_no(p_store_id uuid)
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
  set stock_in_next_seq = stock_in_next_seq + 1
  where id = p_store_id
  returning short_code, stock_in_next_seq - 1 into v_short_code, v_seq;

  return v_short_code || '-SI' || lpad(v_seq::text, 6, '0');
end;
$$;

-- ---------------------------------------------------------------------
-- create_stock_in_batch — batch + lines + one stock_in movement per
-- line, all in one transaction (golden rule: multi-step write = one
-- transaction). p_lines is a JSON array of {variant_id, qty, cost_price}.
-- ---------------------------------------------------------------------
create or replace function create_stock_in_batch(
  p_store_id uuid,
  p_location_id uuid,
  p_supplier_name text,
  p_note text,
  p_lines jsonb,
  p_created_by uuid
)
returns stock_in_batches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_batch stock_in_batches;
  v_line jsonb;
  v_variant_id uuid;
  v_qty int;
  v_cost_price int;
begin
  if not has_role(p_store_id, array['owner', 'manager', 'warehouse']::store_role[]) then
    raise exception 'not allowed to receive stock';
  end if;

  insert into stock_in_batches (store_id, batch_no, supplier_name, note, created_by)
  values (
    p_store_id,
    generate_stock_in_batch_no(p_store_id),
    p_supplier_name,
    p_note,
    p_created_by
  )
  returning * into v_batch;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    v_variant_id := (v_line ->> 'variant_id')::uuid;
    v_qty := (v_line ->> 'qty')::int;
    v_cost_price := (v_line ->> 'cost_price')::int;

    insert into stock_in_lines (batch_id, store_id, variant_id, qty, cost_price)
    values (v_batch.id, p_store_id, v_variant_id, v_qty, v_cost_price);

    perform apply_stock_movement(
      p_store_id,
      v_variant_id,
      p_location_id,
      v_qty,
      'stock_in'::stock_movement_reason,
      'stock_in'::stock_ref_type,
      v_batch.id,
      p_note,
      p_created_by,
      null
    );
  end loop;

  return v_batch;
end;
$$;

-- ---------------------------------------------------------------------
-- sync_problems — used by the nightly ledger check (task 3.6) and later
-- (Level 6) by Shopify sync. Only our_qty/found_at/resolution matter
-- for a ledger mismatch; shopify_qty stays null until Level 6.
-- ---------------------------------------------------------------------
create table sync_problems (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  variant_id uuid references variants (id) on delete cascade,
  our_qty int,
  shopify_qty int,
  reason text not null,
  found_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text
);

create index sync_problems_store_id_idx on sync_problems (store_id);

alter table sync_problems enable row level security;

create policy sync_problems_select on sync_problems
  for select using (is_member(store_id));

create policy sync_problems_update on sync_problems
  for update
  using (has_role(store_id, array['owner', 'manager']::store_role[]))
  with check (has_role(store_id, array['owner', 'manager']::store_role[]));
