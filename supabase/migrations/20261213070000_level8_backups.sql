-- Level 8 task 8.1 — nightly backup export (SPEC §11 "Backups").
-- The nightly job needs to call our own Next.js endpoint (to read
-- every store's data and write CSVs to Supabase Storage), which is an
-- HTTP call pg_cron/pg_net can make but can't authenticate without a
-- secret — and that secret must never be embedded in a migration file
-- (migrations are committed to git). It's stored in Supabase Vault,
-- by name, the same mechanism already used for Shopify client secrets
-- (see 20261213050115_level6_shopify.sql), and created by a one-off
-- disposable script, never a migration.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------
-- A generic named-secret vault helper (the Shopify one is tied to
-- shopify_connections.client_secret_ref; this one is for secrets that
-- aren't owned by a specific row, looked up by a fixed name instead).
-- ---------------------------------------------------------------------
create or replace function create_app_secret(p_name text, p_secret text, p_description text)
returns uuid
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_id uuid;
begin
  v_id := vault.create_secret(p_secret, p_name, p_description);
  return v_id;
end;
$$;

create or replace function get_app_secret(p_name text)
returns text
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_secret text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = p_name;
  return v_secret;
end;
$$;

revoke execute on function create_app_secret(text, text, text) from public, anon, authenticated;
revoke execute on function get_app_secret(text) from public, anon, authenticated;
grant execute on function create_app_secret(text, text, text) to service_role;
grant execute on function get_app_secret(text) to service_role;

-- ---------------------------------------------------------------------
-- Private storage bucket for nightly CSV exports.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('backups', 'backups', false)
on conflict (id) do nothing;

-- No storage.objects policies for anon/authenticated: every read and
-- write goes through the admin (service_role) client — see
-- src/lib/backup.ts and the owner-only "Download backup" button,
-- which generates a short-lived signed URL rather than relying on
-- bucket-level RLS.

-- ---------------------------------------------------------------------
-- trigger_nightly_backup — calls our own /api/backup/export endpoint.
-- Requires the 'app_url' and 'backup_cron_secret' vault secrets to
-- exist (set once via a disposable script, not a migration) before
-- this does anything useful; silently no-ops otherwise.
-- ---------------------------------------------------------------------
create or replace function trigger_nightly_backup()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_app_url text;
  v_secret text;
begin
  v_app_url := get_app_secret('app_url');
  v_secret := get_app_secret('backup_cron_secret');
  if v_app_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := v_app_url || '/api/backup/export',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
end;
$$;

select cron.schedule(
  'nightly-backup-export',
  '30 20 * * *', -- 20:30 UTC = 01:30 Asia/Karachi (after the 01:00 ledger check)
  $$select trigger_nightly_backup();$$
);
