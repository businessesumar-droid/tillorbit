# Progress

Short summary after each Level (simple English, max 10 lines each).

## Level 0 — Setup
Done. Next.js app created with TypeScript, Tailwind, shadcn/ui. Scripts added: lint, typecheck, test, test:e2e, build — all pass. Supabase client helpers added (browser, server, admin). Added `formatPKR`, `toKarachiTime`, `normalizePhonePK` with 15 passing unit tests. `.env.local` filled by Umar; health check confirms the app reaches Supabase. Supabase CLI linked to `tillorbit-dev`. Git pushed to GitHub (`main` + `dev`).

## Level 1 — Foundation: stores, users, security
Done. Database tables made: stores, profiles, store_members, locations, audit_log. Security (RLS) is on for every table, tested for real — one store truly cannot see or touch another store's data (9 passing checks). Login, logout, forgot/reset password, and store switcher all work. BBP Admin screen makes new stores and invites owners. Settings → Users lets the owner invite people, change roles, and set a manager PIN (locks after 5 wrong tries for 10 minutes). Audit log records important changes. App now has a sidebar that changes by role, and a Home page with placeholder cards.
