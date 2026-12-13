-- Verified the nightly backup end-to-end for real against the live
-- deployment (task 8.1): all 13 table CSVs uploaded correctly, but
-- the job takes ~14s (13 sequential Storage uploads) while pg_net's
-- default timeout is 5s — net._http_response logs a false "timeout"
-- even though the Vercel function completes and the backup succeeds.
-- Give it real headroom so the logged outcome is trustworthy.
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
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;
