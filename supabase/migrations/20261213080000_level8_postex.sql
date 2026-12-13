-- Level 8 task 8.5 — PostEx connection storage. Same pattern as
-- shopify_connections (20261213050115): the merchant API token is
-- never in a normal column, only a reference to a Supabase Vault
-- secret. See docs/SPEC_POSTEX.md for the API itself and what's still
-- needed from Umar before this can be used for real.

create table postex_connections (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null unique references stores (id) on delete cascade,
  merchant_token_ref uuid not null,
  status text not null default 'disconnected' check (status in ('connected', 'disconnected', 'error')),
  last_error text,
  connected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger postex_connections_set_updated_at
  before update on postex_connections
  for each row execute function set_updated_at();

alter table postex_connections enable row level security;

create policy postex_connections_select on postex_connections
  for select using (is_member(store_id));

-- No insert/update policy: writes go through the admin (service_role)
-- client from trusted server actions only — see
-- src/app/(app)/settings/postex/actions.ts.

create or replace function create_postex_vault_secret(p_secret text, p_description text)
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

create or replace function update_postex_vault_secret(p_secret_id uuid, p_new_secret text)
returns void
language plpgsql
security definer
set search_path = public, vault
as $$
begin
  perform vault.update_secret(p_secret_id, p_new_secret);
end;
$$;

create or replace function get_postex_merchant_token(p_store_id uuid)
returns text
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_ref uuid;
  v_token text;
begin
  select merchant_token_ref into v_ref from postex_connections where store_id = p_store_id;
  if v_ref is null then
    return null;
  end if;
  select decrypted_secret into v_token from vault.decrypted_secrets where id = v_ref;
  return v_token;
end;
$$;

revoke execute on function create_postex_vault_secret(text, text) from public, anon, authenticated;
revoke execute on function update_postex_vault_secret(uuid, text) from public, anon, authenticated;
revoke execute on function get_postex_merchant_token(uuid) from public, anon, authenticated;
grant execute on function create_postex_vault_secret(text, text) to service_role;
grant execute on function update_postex_vault_secret(uuid, text) to service_role;
grant execute on function get_postex_merchant_token(uuid) to service_role;
