# Progress

Short summary after each Level (simple English, max 10 lines each).

## Level 0 — Setup
Done. Next.js app created with TypeScript, Tailwind, shadcn/ui. Scripts added: lint, typecheck, test, test:e2e, build — all pass. Supabase client helpers added (browser, server, admin). Added `formatPKR`, `toKarachiTime`, `normalizePhonePK` with 15 passing unit tests. `.env.local` filled by Umar; health check confirms the app reaches Supabase. Supabase CLI linked to `tillorbit-dev`. Git pushed to GitHub (`main` + `dev`).

## Level 1 — Foundation: stores, users, security
Done. Database tables made: stores, profiles, store_members, locations, audit_log. Security (RLS) is on for every table, tested for real — one store truly cannot see or touch another store's data (9 passing checks). Login, logout, forgot/reset password, and store switcher all work. BBP Admin screen makes new stores and invites owners. Settings → Users lets the owner invite people, change roles, and set a manager PIN (locks after 5 wrong tries for 10 minutes). Audit log records important changes. App now has a sidebar that changes by role, and a Home page with placeholder cards.

## Level 2 — Products, SKU, barcodes, labels
Done. Products have colors and sizes (variants), each gets its own SKU automatically (e.g. BZR000001) and a barcode. You can make many variants at once with the color × size builder, add extra barcodes, edit prices, and archive old variants. The labels page prints real Code 128 barcodes — either one label per page (for a label printer) or a sheet for a normal printer. Tested for real: SKUs cannot repeat inside one store, but two different stores can use the same SKU text.

## Level 3 — Stock ledger
Done. Stock only ever changes through one safe function, tested with 20 sales happening at the exact same time — the count never loses a sale, not even one. Stock In lets you receive stock and print labels with the right quantities already filled in. Stock Adjust lets you fix counts (damage, lost, count correction) — a warehouse worker needs a manager's PIN to do this, owner/manager don't. The Stock list shows what you have and its value, with filters for low/zero/negative stock, and each item has a full history with a running balance. Every night, the system checks that stock numbers are still correct and flags any problem automatically.

## Level 4 — POS (the billing screen)
Done. The till screen: scan or search an item, it lands in the cart instantly, change quantity, add a discount per line or for the whole bill. If a cashier tries too big a discount or sells more than what's in stock, it asks for a manager's PIN. Pay with cash (shows change), card, or split across several methods. Finishing a sale prints a real receipt and updates stock. You can hold a bill and come back to it later. Opening the till needs a cash amount; closing it shows a report (sales, cash in/out, expected vs counted cash). Tested for real in a browser: open till, scan 3 shoes, split-pay, print receipt, close till — all numbers matched exactly.

## Level 5 — Returns, sales history, reports
Done. Customers can return items (resellable goes back into stock, damaged does not) or exchange for something else, paying the difference or getting money back — tested for real: you cannot return more than was sold, cannot refund more than was paid. Sales history lists every sale with filters, and each one can be reprinted. Reports page shows today's (or any date range's) sales, top-selling items, profit, low stock, and stock value, each with a CSV download. While building Reports I found and fixed a real bug: "today" was being measured in UTC time instead of Karachi time, which could quietly drop a late-night sale out of the day's report — now fixed and tested. The Home page shows real numbers instead of placeholders.

## Level 6 — Shopify
Done. TillOrbit can now connect to the real Bounzar Shopify store. The Shopify app is installed with all the right permissions (read/write products, stock, orders, locations). Settings → Shopify lets you connect, test the connection, pick a location, and turn on webhooks (so Shopify tells TillOrbit about new orders). You can import Shopify products into TillOrbit and match them to existing ones by SKU or barcode. When stock changes in TillOrbit, a background job pushes the new count to Shopify, with retries if Shopify is slow or down, and a "sync problems" screen if it fails 5 times in a row. All of this is covered by automatic tests that pretend to be Shopify, so we know the code is correct without needing the real store every time.
