# Decisions

Write here every choice made where the spec was silent. Format: date — decision — why.

- 12 Dec 2026 — Product name is TillOrbit. Owned by BBP. — Umar's decision.
- 12 Dec 2026 — Multi-store from day one; Bounzar is store #1. — Umar's decision.
- 12 Dec 2026 — BBP builds its own POS; no Shopify POS (it does not run on laptops). — Umar's decision.
- 12 Dec 2026 — TillOrbit is the stock master; Shopify shows TillOrbit's number. — Needed so TillOrbit works for clients without Shopify too.
- 12 Dec 2026 — Vercel Hobby plan during the first 3 months of testing. — Umar's decision.
- 12 Dec 2026 — No FBR live link in v1 (Bounzar shop is under 1,000 sq ft). Empty `fbr_invoice_no` field kept for later. — Umar's decision.
- 12 Dec 2026 — Supabase renamed its keys (new "publishable key" / "secret key" replace the old "anon" / "service_role" names). We keep the env var names `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, filled with the new key values — the Supabase client libraries accept either naming in these fields. — Needed because Umar's Supabase project only shows the new key names.
