-- First-run setup wizard, per Umar's ask: when a brand-new store opens
-- TillOrbit for the first time, show a welcome animation and walk the
-- owner through business details + adding staff (skippable at every
-- step). Existing stores must NOT suddenly see this on their next
-- login, so the column backfills to true (already done) for every
-- store that exists right now, then the default flips to false so
-- every NEW store created from this point on starts unfinished.
alter table stores add column onboarding_completed boolean not null default true;
alter table stores alter column onboarding_completed set default false;
