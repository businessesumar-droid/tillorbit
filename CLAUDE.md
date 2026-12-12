# CLAUDE.md — TillOrbit

## What this is
TillOrbit is a multi-store retail system (POS + one shared stock + online orders) owned by **Backend Billion Pakistan (BBP)**.
Store #1 is **Bounzar** (shoe shop in Karachi + Shopify website). BBP will sell TillOrbit to many businesses later.

Read these before any work, and again when unsure:
1. `docs/SPEC.md` — what to build (the source of truth)
2. `docs/BUILD_PLAN.md` — the order of work (tick boxes as you finish)
3. `docs/DECISIONS.md` — choices you made where the spec was silent (add to it)
4. `docs/PROGRESS.md` — short summary after each Level

## The owner
Umar Mahmood (founder of BBP). His English is not strong.
- Write every message to Umar in **simple English**: short sentences, common words, no idioms.
- Explain any technical word the first time.
- Updates are short: what is done, what is next, anything you need from him.

## Work loop (repeat without stopping)
1. Open `docs/BUILD_PLAN.md`, take the first unticked task that is not blocked.
2. Build it exactly as `docs/SPEC.md` says.
3. Write or update tests.
4. Run: `npm run lint && npm run typecheck && npm test && npm run build`. Fix until all pass.
5. `git add` + `git commit -m "<level.task>: <what>"` on branch `dev`.
6. Tick the box in BUILD_PLAN.md and commit that too.
7. At the end of a Level: update `docs/PROGRESS.md`, `git push origin dev`, give Umar a 5-line update.
8. Go to step 1. Do not wait for Umar unless the task needs him (👤) or it is on the "Stop and ask" list.

If a 👤 task blocks you, skip to the next task that is not blocked and come back later.
If you are unsure about a detail, choose the simplest option that fits the spec, write it in `docs/DECISIONS.md`, and continue.

## Golden rules (never break)
1. **Multi-store:** every business table has `store_id`. RLS is ON for every table. Every server action checks the user belongs to the current store.
2. **One stock:** stock changes ONLY through the Postgres function `apply_stock_movement`. Never update `on_hand` directly anywhere else.
3. **Money is whole PKR integers.** No floats, no paisa.
4. **Time:** store UTC, show Asia/Karachi. "Today" means today in Karachi.
5. **Secrets:** never read, print, log or commit `.env*` files (except `.env.example`). The server-only key is never used in client code. Shopify secrets live in Supabase Vault.
6. **No deletes** of sales, returns, movements, order history or audit rows. Fix with new records.
7. **Every multi-step write is one DB transaction** (Postgres function) with an idempotency key where the spec says so.
8. **Product names never include brand names** (Nike, Adidas, Jordan, Air Force 1, Samba, Yeezy, etc.). This matters for seed/demo data too.
9. Do not add features that are "Not in v1" in SPEC §0.

## Stop and ask Umar first (do not do these on your own)
- Anything that costs money or changes a paid plan.
- Pushing or merging to `main`, or deploying to production.
- Deleting data in Supabase, resetting the database, dropping tables or columns.
- Creating accounts, entering passwords or keys, or anything needing a login he must do.
- Changing anything in the live Shopify store other than what SPEC §7 allows.
- Big changes to the spec (not small details).

When you need him, write ONE clear message: what you need, why, and the exact steps for him, then continue with other unblocked tasks.

## Tech
Next.js (App Router) · TypeScript strict · Tailwind · shadcn/ui · Supabase (Postgres, Auth, RLS, Vault, Storage, scheduled jobs) · Vercel (Hobby plan during testing) · Vitest · Playwright.
Supabase migrations live in `supabase/migrations`. Generate DB types after each migration.
Before using any outside API (Shopify, PostEx, Supabase features), check its current official docs — APIs change.
