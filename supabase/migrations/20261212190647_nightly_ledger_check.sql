-- Level 3 task 3.6 — nightly check that on_hand = sum of movements
-- (SPEC.md §6.7). This is pure SQL (no external API calls), so it runs
-- directly inside Postgres via pg_cron — it works even before the app
-- is deployed anywhere, unlike the Shopify push jobs (Level 6), which
-- need an HTTP endpoint because they call an external API.

create extension if not exists pg_cron with schema extensions;

create or replace function check_ledger_integrity()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  with actual as (
    select
      sl.store_id,
      sl.variant_id,
      sl.location_id,
      sl.on_hand as recorded_on_hand,
      coalesce(sum(sm.qty_change), 0) as computed_on_hand
    from stock_levels sl
    left join stock_movements sm
      on sm.variant_id = sl.variant_id and sm.location_id = sl.location_id
    group by sl.store_id, sl.variant_id, sl.location_id, sl.on_hand
  )
  insert into sync_problems (store_id, variant_id, our_qty, reason)
  select
    a.store_id,
    a.variant_id,
    a.computed_on_hand,
    'ledger_mismatch'
  from actual a
  where a.recorded_on_hand <> a.computed_on_hand
    -- don't re-alert while an existing mismatch report is still open
    and not exists (
      select 1 from sync_problems sp
      where sp.store_id = a.store_id
        and sp.variant_id = a.variant_id
        and sp.reason = 'ledger_mismatch'
        and sp.resolved_at is null
    );
end;
$$;

select cron.schedule(
  'nightly-ledger-check',
  '0 20 * * *', -- 20:00 UTC = 01:00 Asia/Karachi
  $$select check_ledger_integrity();$$
);
