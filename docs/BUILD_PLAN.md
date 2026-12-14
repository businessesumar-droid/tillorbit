# TillOrbit — Build Plan

Work top to bottom. Each task: build → test → `npm run lint && npm run typecheck && npm test && npm run build` pass → commit → tick the box `[x]` → next task.
At the end of each Level: write a short summary in `docs/PROGRESS.md` (simple English, max 10 lines) and push branch `dev`.
Tasks marked 👤 need Umar. If blocked on a 👤 task, skip to the next task that is not blocked and come back later.

---

## Level 0 — Setup (+100 XP)
- [x] 0.1 Create Next.js app (App Router, TypeScript strict, Tailwind, ESLint) in this folder. Add shadcn/ui.
- [x] 0.2 Add scripts: `lint`, `typecheck` (tsc --noEmit), `test` (vitest run), `test:e2e` (playwright), `build`.
- [x] 0.3 Add Supabase client helpers (browser client with publishable/anon key; server client; server-only admin client that can never be imported in client code).
- [x] 0.4 Add `formatPKR()`, `toKarachiTime()`, `normalizePhonePK()` (with Urdu digits) + unit tests.
- [x] 0.5 👤 Umar creates `.env.local` from `.env.example` (Claude must not read it). Check the app starts with `npm run dev` and can reach Supabase (health check page `/api/health` returns ok without printing secrets).
- [x] 0.6 Supabase CLI set up, migrations folder, link to the dev project (👤 Umar may need to run `npx supabase login` once).
- [x] 0.7 Git: `main` and `dev` branches, push `dev` to GitHub (👤 Umar creates the empty private repo `tillorbit` and adds the remote once).

## Level 1 — Foundation: stores, users, security (+200 XP)
- [x] 1.1 Migration: stores, profiles, store_members, locations, audit_log (SPEC §4.1, §4.6). Enums for roles.
- [x] 1.2 RLS policies on all tables + helper functions `is_member(store_id)`, `has_role(store_id, roles[])`, `is_bbp_admin()`.
- [x] 1.3 Login, logout, forgot password. Store switcher. Current store in a secure cookie, checked on every server action.
- [x] 1.4 BBP Admin: create store (creates default location "Main", invites owner), list, suspend/activate.
- [x] 1.5 Settings → Users: invite, role, active, set/reset PIN (hashed). PIN check function + lockout (SPEC §2.2).
- [x] 1.6 Audit log writer + screen.
- [x] 1.7 **Test:** user of store A cannot read/write store B (every table). Must pass.
- [x] 1.8 App layout: sidebar by role, Home placeholder cards.

## Level 2 — Products, SKU, barcodes, labels (+200 XP)
- [x] 2.1 Migration: categories, products, variants, variant_barcodes. SKU generator inside a Postgres function (no gaps, per store).
- [x] 2.2 Products list + filters. Product create/edit with color × size variant builder.
- [x] 2.3 Product page: variants table, add extra barcode, archive rules.
- [x] 2.4 Labels page: Code 128 (use a maintained library such as bwip-js or JsBarcode), label size from settings, one label per page print CSS + A4 sheet option.
- [x] 2.5 Tests: SKU unique per store, two stores can have same SKU text, variant grid creates correct combos.

## Level 3 — Stock ledger (+250 XP)
- [x] 3.1 Migration: stock_levels, stock_movements, stock_in_batches, stock_in_lines.
- [x] 3.2 Postgres function `apply_stock_movement` with row lock (the ONLY way to change stock).
- [x] 3.3 Stock in screen → batch → movements → open labels with quantities.
- [x] 3.4 Stock adjust screen (reasons, PIN for warehouse).
- [x] 3.5 Stock list + movement history with running balance.
- [x] 3.6 Nightly ledger check (scheduled job) → sync_problems.
- [x] 3.7 Tests: concurrent movements keep correct totals; on hand always = sum of movements.

## Level 4 — POS (+400 XP)
- [x] 4.1 Migration: register_sessions, cash_movements, sales, sale_lines, sale_payments, held_bills.
- [x] 4.2 Open register / cash in-out / close register with report.
- [x] 4.3 POS screen: always-focused scan box, barcode lookup, search, cart, qty, discounts with limits + PIN, stock warnings + PIN.
- [x] 4.4 Payment dialog: cash with change, other methods, split.
- [x] 4.5 `complete_sale` Postgres function (one transaction, idempotency key, receipt number, movements).
- [x] 4.6 Receipt (80 mm print CSS) + reprint.
- [x] 4.7 Hold / resume bills. Offline banner.
- [x] 4.8 Keyboard shortcuts. Speed check: scan → line < 300 ms.
- [x] 4.9 Playwright test: open register → scan 3 items → split payment → receipt → close register → numbers correct.

## Level 5 — Returns, sales history, reports (+300 XP)
- [x] 5.1 Migration: returns, return_lines, return_payments.
- [x] 5.2 Returns screen (receipt barcode / search), conditions, window rule + PIN, return slip.
- [x] 5.3 Exchange flow (credit into new sale).
- [x] 5.4 Sales history + detail.
- [x] 5.5 Reports (SPEC §5.15) + CSV export.
- [x] 5.6 Home cards with real numbers.
- [x] 5.7 Tests: cannot return more than sold; refund ≤ paid; damaged return does not restock.

## Level 6 — Shopify (+400 XP)
- [x] 6.1 Read Shopify's current docs: Dev Dashboard custom apps, client credentials grant, Admin GraphQL inventory mutations, webhooks + HMAC. Write a short note in `docs/DECISIONS.md` with the exact API version and calls used.
- [x] 6.2 👤 Umar (or Habib) creates the custom app in Shopify Dev Dashboard and installs it on the Bounzar store. Claude writes the exact click-by-click steps in `docs/SHOPIFY_SETUP.md` for him. — Done: app created, installed on the real Bounzar store, scopes pushed live via Shopify CLI.
- [x] 6.3 Migration: shopify_connections (secret in Vault), webhook_events, sync_queue, sync_problems.
- [x] 6.4 Settings → Shopify: connect, test, choose location, register webhooks, show status. — Built and error-path tested; the live connect/test/webhook calls themselves are not yet verified against a real store (blocked on 6.2/Umar).
- [x] 6.5 Import and link products (SPEC §7.3) with summary. — Built (SKU/barcode matching, create+write-back-SKU, initial stock choice); not yet run against a real store (blocked on 6.2/Umar).
- [x] 6.6 Push stock jobs + retry runner + sync problems screen. — Retry/backoff/5-failure-to-sync_problems logic verified for real against an unreachable fake domain. The pg_cron schedule that calls this every minute can only be wired up once the app is deployed (Boss Fight) — see DECISIONS.md.
- [x] 6.7 Tests with mocked Shopify API.

## Level 7 — Online orders (+400 XP)
- [x] 7.1 Migration: customers, online_orders, online_order_lines, order_status_history.
- [x] 7.2 Webhook endpoint: HMAC verify, dedupe, create order, stock movements, stock_problem flag.
- [x] 7.3 Duplicate check + fake score (SPEC §8.3, §8.4) with unit tests for every rule.
- [x] 7.4 Orders screen: tabs with counts, filters, bulk status change, CSV.
- [x] 7.5 Order detail: customer block, tap-to-call, WhatsApp link, allowed status buttons, tracking fields, notes, history.
- [x] 7.6 Status rules + stock effects (restock once) + customer counters (SPEC §8.2).
- [x] 7.7 Customers list/detail + blacklist.
- [x] 7.8 Mobile layout check for orders screens.

## Level 8 — Hardening (+300 XP)
- [x] 8.1 Nightly backup export + "Download backup" button.
- [x] 8.2 Security review: RLS on every table, no secret in client bundle, webhook verification, rate limits on PIN and login.
- [x] 8.3 Error pages, empty states, loading states. Remove debug code.
- [x] 8.4 Seed script for a demo store (for selling TillOrbit to other businesses later).
- [x] 8.5 PostEx: read current PostEx API docs, write `docs/SPEC_POSTEX.md`, then build booking + tracking. — Built and unit tested against the documented contract; never made a real call (no PostEx merchant account/token exists yet — needs Umar, see docs/SPEC_POSTEX.md).

## Level 9 — Polish & extras (Umar's direct requests, outside the original spec)
- [x] 9.1 Full visual redesign: TillOrbit logo/brand identity, indigo/violet color system, redesigned sidebar/app shell, redesigned Home + auth flow + POS visuals.
- [x] 9.2 In-app Help & training guide: what every tab does, who it's for, and why — for training staff.
- [x] 9.3 App-wide loading feedback: top-of-page progress bar on navigation, spinner + disabled state on every Save/submit button.
- [x] 9.4 Real speed: parallelized independent database queries (Promise.all) across every list/detail page that had them running one at a time.
- [x] 9.5 Help page rewrite: a first-day cashier walkthrough plus a concrete worked example under every tab's explanation.
- [x] 9.6 BBP Admin expansion: per-store detail page (sales/orders/stock value/sync problems/users), business-details edit, and an internal plan label (standard/growth/enterprise) for BBP's own tracking — no real billing involved.
- [x] 9.7 POS: optional "Who's on the counter?" free-text name field for shared tills, saved on the sale and shown on the receipt and sale detail.
- [x] 9.8 Connected brand-new-product creation straight into Stock In ("Stock in now" button → pre-filled quantity screen), so receiving stock with no barcode yet is one continuous trip.
- [x] 9.9 Self-service settings: `/settings/account` (name, phone, profile photo, email change, password change) and `/settings/business` (store details + a physical-location link), for every store, not just BBP.
- [x] 9.10 Premium polish: page-transition fade-in on every navigation, hover-lift on dashboard stat cards.

## 🐉 Boss Fight — Real test in the Bounzar shop (+1000 XP)
- [ ] B.1 👤 Deploy `dev` to a Vercel preview, Umar + Younus test every flow with real stock (no real customers yet).
- [ ] B.2 👤 Fix list from testing.
- [ ] B.3 👤 Umar approves merge to `main` (production).
