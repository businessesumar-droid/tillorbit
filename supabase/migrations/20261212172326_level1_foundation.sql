-- Level 1 — Foundation: stores, users, locations, audit log.
-- SPEC.md §4.1, §4.6. RLS is enabled on every table with no policies yet;
-- policies are added in the next migration (1.2). Enabling RLS with no
-- policy means "deny all" by default — safer than having RLS off.

create extension if not exists pgcrypto;

-- Generic trigger function to keep updated_at current on every UPDATE.
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- stores
-- ---------------------------------------------------------------------
create type store_status as enum ('active', 'suspended');

create table stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  short_code text not null check (short_code ~ '^[A-Z]{2,5}$'),
  address text,
  phone text,
  ntn text,
  receipt_footer text,
  return_window_days int not null default 7 check (return_window_days >= 0),
  cashier_max_discount_pct int not null default 0 check (cashier_max_discount_pct between 0 and 100),
  low_stock_threshold int not null default 2 check (low_stock_threshold >= 0),
  label_width_mm int not null default 50 check (label_width_mm > 0),
  label_height_mm int not null default 25 check (label_height_mm > 0),
  fake_score_threshold int not null default 60 check (fake_score_threshold between 0 and 100),
  high_cod_amount int not null default 25000 check (high_cod_amount >= 0),
  fbr_enabled boolean not null default false,
  sku_next_seq bigint not null default 1,
  receipt_next_seq bigint not null default 1,
  return_next_seq bigint not null default 1,
  timezone text not null default 'Asia/Karachi',
  currency text not null default 'PKR',
  status store_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index stores_short_code_key on stores (short_code);

create trigger stores_set_updated_at
  before update on stores
  for each row execute function set_updated_at();

alter table stores enable row level security;

-- ---------------------------------------------------------------------
-- profiles (one row per auth user)
-- ---------------------------------------------------------------------
create table profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  is_bbp_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on profiles
  for each row execute function set_updated_at();

alter table profiles enable row level security;

-- Auto-create a profile row whenever a new auth user signs up.
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------
-- store_members
-- ---------------------------------------------------------------------
create type store_role as enum ('owner', 'manager', 'cashier', 'warehouse', 'order_agent');

create table store_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role store_role not null,
  pin_hash text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, user_id)
);

create index store_members_user_id_idx on store_members (user_id);
create index store_members_store_id_idx on store_members (store_id);

create trigger store_members_set_updated_at
  before update on store_members
  for each row execute function set_updated_at();

alter table store_members enable row level security;

-- ---------------------------------------------------------------------
-- locations (v1: one default "Main" location per store)
-- ---------------------------------------------------------------------
create table locations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index locations_store_id_idx on locations (store_id);

-- Only one default location per store.
create unique index locations_one_default_per_store
  on locations (store_id)
  where is_default;

create trigger locations_set_updated_at
  before update on locations
  for each row execute function set_updated_at();

alter table locations enable row level security;

-- ---------------------------------------------------------------------
-- audit_log (no deletes, no updates — append only)
-- ---------------------------------------------------------------------
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores (id) on delete cascade,
  user_id uuid references auth.users (id),
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_store_id_idx on audit_log (store_id);
create index audit_log_entity_idx on audit_log (entity, entity_id);

alter table audit_log enable row level security;
