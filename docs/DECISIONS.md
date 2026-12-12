# Decisions

Write here every choice made where the spec was silent. Format: date — decision — why.

- 12 Dec 2026 — Product name is TillOrbit. Owned by BBP. — Umar's decision.
- 12 Dec 2026 — Multi-store from day one; Bounzar is store #1. — Umar's decision.
- 12 Dec 2026 — BBP builds its own POS; no Shopify POS (it does not run on laptops). — Umar's decision.
- 12 Dec 2026 — TillOrbit is the stock master; Shopify shows TillOrbit's number. — Needed so TillOrbit works for clients without Shopify too.
- 12 Dec 2026 — Vercel Hobby plan during the first 3 months of testing. — Umar's decision.
- 12 Dec 2026 — No FBR live link in v1 (Bounzar shop is under 1,000 sq ft). Empty `fbr_invoice_no` field kept for later. — Umar's decision.
- 12 Dec 2026 — Manager PIN lockout (SPEC §2.2: "5 wrong PINs in 10 minutes → locked for 10 minutes for that terminal") is tracked per STORE, not per terminal or per specific manager. — There is no "terminal" entity in the v1 data model, and PIN checks must work against any active owner/manager's PIN, not one specific person's. A single shared lockout row per store is the simplest correct match for the spec's intent (slow down brute-forcing, store-wide).
- 12 Dec 2026 — Added a migration granting table/sequence/function privileges to `anon`/`authenticated`/`service_role` (plus `ALTER DEFAULT PRIVILEGES` so future tables get them automatically). — Needed because tables created by hand-written SQL migrations are not auto-granted to Supabase's API roles the way the dashboard table editor does it; RLS policies alone don't let a role touch a table without the underlying SQL GRANT. Found and fixed by writing a real test (two stores, two users) that tried to prove Level 1 security actually works end to end.
- 12 Dec 2026 — Next.js 16's experimental "Cache Components" (`cacheComponents`/`partialPrefetching` in next.config.ts) was turned off. — Nearly every TillOrbit page is per-user/per-store dynamic data (auth, store-scoped reads), so the static-shell model would need manual Suspense boundaries on almost every route for no real benefit in v1.
- 12 Dec 2026 — Renamed `middleware.ts` to `proxy.ts` (Next.js 16 renamed the file convention; `middleware` still works but is deprecated and warns on build). — Umar's decision not needed; following Next.js's own current docs per CLAUDE.md's "check current docs" rule.
- 12 Dec 2026 — Supabase renamed its keys (new "publishable key" / "secret key" replace the old "anon" / "service_role" names). We keep the env var names `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, filled with the new key values — the Supabase client libraries accept either naming in these fields. — Needed because Umar's Supabase project only shows the new key names.
