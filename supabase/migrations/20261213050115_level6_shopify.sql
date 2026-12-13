-- Level 6 — Shopify integration. SPEC.md §4.6, §7.
-- The Shopify client secret is NEVER stored in a normal column — only
-- a reference (client_secret_ref) to a Supabase Vault secret. The
-- functions that read/write the actual secret text are restricted to
-- service_role only (never reachable from the browser's anon key),
-- since a SECURITY DEFINER function returning secret text would
-- otherwise be a bigger hole than a normal RLS-protected table.

create extension if not exists supabase_vault;

create type shopify_connection_status as enum ('connected', 'error');

create table shopify_connections (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null unique references stores (id) on delete cascade,
  shop_domain text not null,
  client_id text not null,
  client_secret_ref uuid not null,
  api_version text not null default '2026-10',
  shopify_location_id text,
  status shopify_connection_status not null default 'error',
  last_error text,
  connected_at timestamptz,
  last_full_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger shopify_connections_set_updated_at
  before update on shopify_connections
  for each row execute function set_updated_at();

alter table shopify_connections enable row level security;

create policy shopify_connections_select on shopify_connections
  for select using (is_member(store_id));

-- No insert/update policy: all writes happen via the admin
-- (service_role) client from trusted Next.js server actions — see
-- src/app/(app)/settings/shopify/actions.ts — so the
-- client_secret_ref can never be swapped in by an ordinary
-- authenticated request.

-- ---------------------------------------------------------------------
-- webhook_events — dedupe by Shopify's own webhook id.
-- ---------------------------------------------------------------------
create table webhook_events (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  topic text not null,
  external_id text,
  webhook_id text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text,
  unique (store_id, webhook_id)
);

create index webhook_events_store_id_idx on webhook_events (store_id);

alter table webhook_events enable row level security;

create policy webhook_events_select on webhook_events
  for select using (is_member(store_id));

-- No insert policy: webhooks arrive with no user session, so the
-- webhook Route Handler uses the admin (service_role) client, which
-- bypasses RLS entirely — same as the Postgres functions elsewhere.

-- ---------------------------------------------------------------------
-- sync_queue — push_stock jobs, retried with backoff.
-- ---------------------------------------------------------------------
create type sync_queue_kind as enum ('push_stock');
create type sync_queue_status as enum ('pending', 'done', 'failed');

create table sync_queue (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  variant_id uuid not null references variants (id) on delete cascade,
  kind sync_queue_kind not null default 'push_stock',
  status sync_queue_status not null default 'pending',
  attempts int not null default 0,
  last_error text,
  run_after timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index sync_queue_store_id_idx on sync_queue (store_id);
create index sync_queue_run_after_idx on sync_queue (status, run_after);

-- Only one PENDING job per variant at a time — new movements merge
-- into the existing pending job instead of piling up duplicates.
-- done/failed rows are history and can accumulate freely.
create unique index sync_queue_one_pending_per_variant
  on sync_queue (store_id, variant_id, kind)
  where status = 'pending';

alter table sync_queue enable row level security;

create policy sync_queue_select on sync_queue
  for select using (is_member(store_id));

-- ---------------------------------------------------------------------
-- Vault-backed secret helpers — service_role only (see note above).
-- ---------------------------------------------------------------------
create or replace function create_shopify_vault_secret(p_secret text, p_description text)
returns uuid
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_id uuid;
begin
  v_id := vault.create_secret(p_secret, gen_random_uuid()::text, p_description);
  return v_id;
end;
$$;

create or replace function update_shopify_vault_secret(p_secret_id uuid, p_new_secret text)
returns void
language plpgsql
security definer
set search_path = public, vault
as $$
begin
  perform vault.update_secret(p_secret_id, p_new_secret);
end;
$$;

create or replace function get_shopify_client_secret(p_store_id uuid)
returns text
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_ref uuid;
  v_secret text;
begin
  select client_secret_ref into v_ref from shopify_connections where store_id = p_store_id;
  if v_ref is null then
    return null;
  end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where id = v_ref;
  return v_secret;
end;
$$;

revoke execute on function create_shopify_vault_secret(text, text) from public, anon, authenticated;
revoke execute on function update_shopify_vault_secret(uuid, text) from public, anon, authenticated;
revoke execute on function get_shopify_client_secret(uuid) from public, anon, authenticated;
grant execute on function create_shopify_vault_secret(text, text) to service_role;
grant execute on function update_shopify_vault_secret(uuid, text) to service_role;
grant execute on function get_shopify_client_secret(uuid) to service_role;

-- ---------------------------------------------------------------------
-- apply_stock_movement: enqueue a push_stock job for Shopify-linked
-- variants after every movement (SPEC.md §6.5). Re-creating the whole
-- function (same signature) to add this at the end.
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
  v_is_linked boolean;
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

  select (shopify_variant_id is not null) into v_is_linked
  from variants where id = p_variant_id;

  if v_is_linked then
    insert into sync_queue (store_id, variant_id, kind, status)
    values (p_store_id, p_variant_id, 'push_stock', 'pending')
    on conflict (store_id, variant_id, kind) where status = 'pending' do nothing;
  end if;

  return v_movement;
end;
$$;
