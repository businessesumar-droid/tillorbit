# TillOrbit — Software Specification v1

Owner: Backend Billion Pakistan (BBP). BBP owns this software and sells it to many businesses.
First client (store #1): **Bounzar** (shoe brand, one big plaza-type shop in Karachi + Shopify website).
Version: 1.0 — 12 December 2026.

This document is complete on purpose. A builder must be able to build v1 from it without asking questions.
If something is truly missing, follow the closest rule here, write the choice in `docs/DECISIONS.md`, and continue.

---

## 0. What TillOrbit is

TillOrbit is one web app (runs in the browser on any laptop, tablet or phone) that gives a retail business:

1. **One stock** for the physical shop and the online store. A sale anywhere reduces the same number.
2. **Shop billing (POS)** with a barcode scanner and printed receipts.
3. **SKU + barcode labels** for every item that enters the warehouse.
4. **Online order control**: every Shopify order with a status, automatic duplicate and fake-order detection.
5. **Many stores in one system** (multi-store / multi-tenant). Each business sees only its own data.

### v1 goals (must work)
- Products with variants (color × size), SKU, barcode, price, cost.
- Stock in (receive stock) + print labels.
- Stock adjustments with reasons. Full stock history (ledger).
- POS: scan, cart, discounts, payments (incl. split), receipt, hold bill, returns and exchanges, day open/close.
- Shopify: connect, import/link products, push stock, receive orders by webhook, keep stock in sync.
- Online orders screen: status tabs with counts, duplicate + fake detection, status history, customers, blacklist.
- Reports: today and date-range sales, payment methods, top items, low stock, stock value.
- Roles and permissions, manager PIN approvals, audit log.
- BBP admin: create and manage stores.

### Not in v1 (do not build now)
Offline POS · FBR live link (keep the empty field only) · PostEx API (Level 8, spec written at that time after checking current PostEx API docs) · Review Software / social dashboards · loyalty points · purchase orders and suppliers ledger · stock transfers between locations · accounting · Urdu UI · WhatsApp automation · confirmation calls.

---

## 1. Words used in this document

| Word | Meaning |
|---|---|
| Store | One client business (Bounzar is store #1). Everything belongs to one store. |
| Location | A place that holds stock inside a store. v1: one default location per store ("Main"). |
| Product | A shoe model, e.g. "Bounzar Street Low". |
| Variant | One sellable item: product + color + size. Has its own SKU, barcode, price, stock. |
| SKU | Our own item code, e.g. `BZR000123`. Unique per store. Printed as the barcode. |
| On hand | Number of units the store has right now. |
| Movement | One row in the stock ledger: +/− quantity with a reason. On hand = sum of movements. |
| POS | The billing screen in the shop. |
| Register session | One cash drawer "day": open with cash, close with a count. |
| Online order | An order from the Shopify website. |
| PKR | Pakistani rupees. **All money is whole rupees (integers). No paisa. No floats.** |

---

## 2. Users, roles, permissions

### 2.1 Roles

| Role | Who (Bounzar example) | Scope |
|---|---|---|
| `bbp_admin` | Umar, BBP staff | All stores. Create stores. Everything. Flag on the profile, not per store. |
| `owner` | Habib | Everything inside his store. |
| `manager` | Shop manager | POS + approvals + returns + stock adjust + day close + reports. |
| `cashier` | Counter staff | POS sales, hold bills, open/close own register session. |
| `warehouse` | Warehouse guy | Products (view), stock in, print labels, report damage (needs manager approval). |
| `order_agent` | Younus | Online orders, customers, blacklist, view products and stock. |

One user can belong to many stores with a different role in each (`store_members`).

### 2.2 Permission matrix (✅ allowed, 🔑 needs manager PIN, ❌ not allowed)

| Action | owner | manager | cashier | warehouse | order_agent |
|---|---|---|---|---|---|
| POS sale | ✅ | ✅ | ✅ | ❌ | ❌ |
| Line or bill discount up to cashier limit (setting, default 0%) | ✅ | ✅ | ✅ | ❌ | ❌ |
| Discount above cashier limit | ✅ | ✅ | 🔑 | ❌ | ❌ |
| Sell when stock shows 0 or less | ✅ | ✅ | 🔑 | ❌ | ❌ |
| Return / exchange inside return window | ✅ | ✅ | 🔑 | ❌ | ❌ |
| Return outside return window | ✅ | 🔑 (owner PIN not needed, manager is enough) | 🔑 | ❌ | ❌ |
| Open / close register session | ✅ | ✅ | ✅ (own) | ❌ | ❌ |
| Cash in / cash out of drawer | ✅ | ✅ | 🔑 | ❌ | ❌ |
| Create / edit products, prices | ✅ | ✅ | ❌ | ❌ | ❌ |
| Stock in + print labels | ✅ | ✅ | ❌ | ✅ | ❌ |
| Stock adjustment (damage, lost, count fix) | ✅ | ✅ | ❌ | 🔑 | ❌ |
| Online orders: view, change status, notes | ✅ | ✅ | ❌ | ❌ | ✅ |
| Customers + blacklist | ✅ | ✅ | ❌ | ❌ | ✅ |
| Reports | ✅ | ✅ | ❌ (own session only) | ❌ | Online reports only |
| Store settings, users, Shopify connection | ✅ | ❌ | ❌ | ❌ | ❌ |
| Audit log | ✅ (view) | ✅ (view) | ❌ | ❌ | ❌ |

**Manager PIN:** each `owner`/`manager` member has a 4–6 digit PIN (stored hashed with bcrypt/argon2). When a 🔑 action happens, a small dialog asks for a manager PIN. The approving user is saved on the record (`approved_by`). 5 wrong PINs in 10 minutes → PIN entry locked for 10 minutes for that terminal.

**Nobody can delete** sales, returns, movements, status history or audit rows. Mistakes are fixed with a new record (return, adjustment, status change).

---

## 3. Multi-store rules (most important technical rule)

1. Every business table has `store_id uuid not null`.
2. **Row Level Security (RLS) is ON for every table.** A user can read/write a row only if they are an active member of that row's store (or `is_bbp_admin = true`). Role checks also live in RLS policies or in security-definer Postgres functions.
3. The browser uses only the Supabase anon/publishable key + the user's login. The service-role/secret key is used **only on the server** (Next.js server code, webhooks, cron), never sent to the browser.
4. Every unique code is unique **per store**: SKU, barcode, receipt number, return number, customer phone.
5. The current store is chosen after login (store switcher if the user has more than one). Every server action checks the user belongs to that store.
6. Tests must prove that a user of store A cannot read or change anything of store B (Level 1 test).

---

## 4. Data model (Postgres / Supabase)

Types: `uuid` ids (default `gen_random_uuid()`), `timestamptz` times (stored UTC, shown Asia/Karachi), money `integer` PKR, quantities `integer`.
Every table also has `created_at timestamptz default now()`; editable tables have `updated_at`.

### 4.1 Stores and users
- **stores**: id, name, short_code (2–5 uppercase letters, unique globally, used in SKU and receipt numbers, e.g. `BZR`), address, phone, ntn (nullable), receipt_footer (text), return_window_days (int, default 7), cashier_max_discount_pct (int, default 0), low_stock_threshold (int, default 2), label_width_mm (default 50), label_height_mm (default 25), fake_score_threshold (default 60), high_cod_amount (default 25000), fbr_enabled (bool, default false, **no logic in v1**), sku_next_seq (bigint, default 1), receipt_next_seq (bigint, default 1), return_next_seq (bigint, default 1), timezone (default 'Asia/Karachi'), currency (default 'PKR'), status (active/suspended).
- **profiles**: user_id (pk, = auth.users.id), full_name, phone, is_bbp_admin (bool, default false).
- **store_members**: id, store_id, user_id, role (enum above), pin_hash (nullable), active (bool). Unique (store_id, user_id).
- **locations**: id, store_id, name, is_default. One default "Main" created with every store.

### 4.2 Catalog
- **categories**: id, store_id, name. Unique (store_id, name).
- **products**: id, store_id, name, category_id, description (nullable), default_cost (int), default_price (int), status (active/archived), shopify_product_id (text, nullable), image_url (nullable).
- **variants**: id, store_id, product_id, color (text), size (text), sku (text), cost_price (int), sale_price (int), status (active/archived), shopify_variant_id (nullable), shopify_inventory_item_id (nullable). Unique (store_id, sku). Unique (product_id, color, size).
- **variant_barcodes**: id, store_id, variant_id, code. Unique (store_id, code). Every variant gets its SKU as a barcode row automatically. Extra codes (e.g. the box's factory barcode) can be added.

**SKU rule:** `short_code` + 6-digit zero-padded number from `stores.sku_next_seq`, taken inside the same transaction (no gaps reused). Example: `BZR000001`. Only letters and digits (safest for all scanners). Barcode type: **Code 128**.

### 4.3 Stock
- **stock_levels**: store_id, variant_id, location_id, on_hand (int). Primary key (variant_id, location_id).
- **stock_movements**: id, store_id, variant_id, location_id, qty_change (int, never 0), reason (enum below), ref_type (text: sale, return, online_order, stock_in, adjustment, import), ref_id (uuid), note, created_by, approved_by (nullable), created_at.
- Reasons: `stock_in`, `pos_sale`, `pos_return_resellable`, `online_sale`, `online_cancel_restock`, `online_return_restock`, `adjust_damage`, `adjust_lost`, `adjust_count`, `adjust_other`, `initial_import`.
- **stock_in_batches**: id, store_id, batch_no, supplier_name (nullable), note, created_by. **stock_in_lines**: id, batch_id, store_id, variant_id, qty, cost_price.

**Stock golden rule:** stock is **only** changed by one Postgres function `apply_stock_movement(...)` (security definer) that inserts the movement and updates `stock_levels.on_hand` in the same transaction with a row lock. No other code updates `on_hand`. A nightly check recomputes on_hand from movements and reports any difference.

### 4.4 POS
- **register_sessions**: id, store_id, location_id, opened_by, opened_at, opening_cash, closed_by, closed_at, expected_cash, counted_cash, difference, note, status (open/closed). One open session per user per store at a time.
- **cash_movements**: id, store_id, session_id, type (in/out), amount, reason, created_by, approved_by.
- **sales**: id, store_id, location_id, receipt_no (text, unique per store), session_id, cashier_id, customer_id (nullable), subtotal, discount_total, total, paid_total, change_due, status (completed), fbr_invoice_no (nullable, unused in v1), approved_by (nullable), created_at.
- **sale_lines**: id, store_id, sale_id, variant_id, qty, unit_price, line_discount, line_total, unit_cost_snapshot.
- **sale_payments**: id, store_id, sale_id, method (cash, card, bank_transfer, jazzcash, easypaisa, other), amount, reference (nullable).
- **held_bills**: id, store_id, created_by, label, cart_json, created_at. (Deleted when resumed or discarded — the only deletable table.)
- **returns**: id, store_id, return_no, original_sale_id, reason, refund_total, approved_by, created_by, session_id, exchange_sale_id (nullable).
- **return_lines**: id, store_id, return_id, sale_line_id, variant_id, qty, condition (resellable/damaged), refund_amount.
- **return_payments**: id, store_id, return_id, method, amount.

Receipt number: `short_code` + `-` + 6 digits from `receipt_next_seq`, e.g. `BZR-000001`. Return number: `short_code` + `-R` + 6 digits, e.g. `BZR-R000001`.

### 4.5 Online
- **customers**: id, store_id, name, phone_normalized, phone_raw, city, address, orders_count, delivered_count, returned_count, refused_count, blacklisted (bool), blacklist_reason, notes. Unique (store_id, phone_normalized).
- **online_orders**: id, store_id, source ('shopify'), shopify_order_id (text), order_number (text, e.g. "#1023"), customer_id, customer_name, phone_raw, phone_normalized, address, city, payment_type (cod/prepaid), subtotal, shipping, discount, total, status (enum §8), fake_score (int), fake_reasons (jsonb array of text), duplicate_of (uuid, nullable), stock_problem (bool), courier (text, nullable), tracking_no (nullable), return_received (bool, nullable), return_condition (resellable/damaged, nullable), notes, status_changed_at, shopify_created_at. Unique (store_id, shopify_order_id).
- **online_order_lines**: id, store_id, order_id, variant_id (nullable if SKU not found), shopify_line_item_id, sku, title, qty, unit_price.
- **order_status_history**: id, store_id, order_id, from_status, to_status, changed_by (nullable = system), note, created_at.

### 4.6 Integration and system
- **shopify_connections**: id, store_id (unique), shop_domain, client_id, client_secret_ref (reference to a Supabase Vault secret — **the secret itself is never in a normal column**), api_version, shopify_location_id, status (connected/error), last_error, connected_at, last_full_sync_at.
- **webhook_events**: id, store_id, topic, external_id, webhook_id (Shopify's event id header), payload (jsonb), received_at, processed_at, error. Unique (store_id, webhook_id) → duplicate deliveries are ignored.
- **sync_queue**: id, store_id, variant_id, kind ('push_stock'), status (pending/done/failed), attempts, last_error, run_after.
- **sync_problems**: id, store_id, variant_id, our_qty, shopify_qty, found_at, resolved_at, resolution.
- **audit_log**: id, store_id, user_id, action, entity, entity_id, before (jsonb), after (jsonb), created_at. Written for: price change, product edit, user/role change, settings change, discount approval, stock adjustment, status override, blacklist change, register close, login as different store by bbp_admin.

---

## 5. Screens

General UI rules: clean, fast, large touch targets. English labels in simple words. Money shown as `Rs 4,500` (comma thousands, no decimals). Dates `12 Dec 2026, 4:35 PM` in Asia/Karachi. Every list: search, filters, pagination (50 rows). Every destructive-looking button asks "Are you sure?". Errors in plain words ("This SKU is already used by Bounzar Street Low – White – 42").

### 5.1 Login
Email + password (Supabase Auth). "Forgot password" email. After login: if member of 1 store → open it; if more → store switcher; if bbp_admin → store switcher with all stores + "BBP Admin" link.

### 5.2 Home (today)
Cards: Today's shop sales (Rs, count), Today's online orders (new / to confirm), Cash in drawer (open session), Low stock count, Sync problems count, Orders with stock problem. Quick buttons: New sale, Stock in, Online orders.

### 5.3 Products
- **List:** name, category, variants count, total on hand, price range, Shopify linked (yes/no), status. Filters: category, low stock, not linked to Shopify, archived.
- **Create/edit product:** name, category (select or create), description, default cost, default price. **Variant builder:** enter colors (chips) and sizes (chips) → grid of all combinations; each cell has checkbox (include), cost, price (pre-filled with defaults). Save → creates variants with auto SKUs. Editing price of a variant → audit row + queue Shopify price update (Level 6).
- **Product page:** variants table with SKU, barcode(s), color, size, price, cost, on hand, Shopify link status, buttons: Print labels, Add extra barcode, Archive.
- Rules: cannot archive a variant with on hand ≠ 0 (must adjust to 0 first with a reason). Cannot change SKU after creation. Product name must not be empty, 2–120 chars. Price ≥ 0, cost ≥ 0. Warn (not block) if price < cost.

### 5.4 Stock in (receive stock)
Header: supplier name (optional), note. Lines: scan a barcode or search a variant, or "New product" shortcut (opens product create in a side panel and returns). Each line: variant, qty (> 0), cost (pre-filled). Save → creates batch, one `stock_in` movement per line, then opens **Print labels** with each variant's qty pre-filled.

### 5.5 Print labels
Choose variants + count each. Label (size from store settings, default 50 × 25 mm): store short name, product name (cut to fit), color / size, price `Rs 4,500`, Code 128 barcode of the SKU with the SKU text under it. Print with the browser print dialog using a CSS page size equal to the label size (one label per page) so any thermal label printer works. Also "A4 sheet" option (e.g. 3 × 8 grid) for normal printers.

### 5.6 Stock adjust
Pick variant (scan/search), new count OR +/- quantity, reason (damage, lost, count correction, other), note (required for "other"). Warehouse role needs manager PIN. Creates movement + audit row.

### 5.7 Stock list and history
Table of variants with on hand, value at cost (on_hand × cost), value at price. Filters: low stock (≤ threshold), zero, negative. Click → movement history (date, reason, qty change, ref link, user, balance after).

### 5.8 POS (sale screen) — must be fast
Layout (≥ 1280 px wide): left = cart, right = totals and payment. A scan/search box is **always focused**; after any action focus returns to it.
- Scan a barcode → look up `variant_barcodes` in this store → add 1 to cart (if already in cart, +1). Target: line appears in under 300 ms.
- Unknown barcode → beep sound + red message "Item not found" + "Search" option. Never add unknown items.
- Search by product name or SKU (typeahead, 10 results, shows color/size/price/on hand).
- Cart line: name, color, size, unit price, qty (+/−, typed), line discount (Rs or %), line total, remove.
- Bill discount (Rs or %). Discounts above `cashier_max_discount_pct` need manager PIN.
- If a line's qty > on hand → warning "Only N in stock"; completing needs manager PIN (records `approved_by`, allows on hand to go negative, shows in Stock list "negative" filter).
- Customer (optional): phone → find/create customer.
- **Pay:** buttons Cash, Card, Bank transfer, JazzCash, Easypaisa, Other, Split. Cash shows "Amount given" and change. Split allows many payment rows until paid total = bill total. Non-cash methods have optional reference text.
- **Complete sale** (one DB transaction): sale + lines + payments + one `pos_sale` movement per line + receipt number. Then show receipt and print. Then empty cart.
- **Hold bill:** saves the cart with a label; "Held bills" list to resume. Held bills do **not** change stock.
- Cannot sell without an open register session → prompt "Open register" (opening cash).
- Keyboard: Enter in scan box adds item; F2 = pay; F4 = hold; Esc = close dialog.
- If internet is down: red banner "No internet — sales cannot be saved". Block Complete. (Offline mode is not in v1.)

### 5.9 Receipt (80 mm thermal, browser print)
Store name, address, phone, NTN (if set), receipt no, date-time, cashier name, lines (name, color/size, qty × price, line discount, line total), subtotal, discount, **total**, payments by method, cash given, change, receipt footer (return policy), Code 128 barcode of the receipt number (used for returns), "Thank you". Reprint from sales history (marked "REPRINT").

### 5.10 Returns and exchanges
Start: scan receipt barcode or search receipt no / phone / date. Show sale lines with qty sold and qty already returned. Choose lines and qty (≤ sold − already returned). For each: condition resellable (stock goes back: `pos_return_resellable`) or damaged (no stock back; logged). Reason (required). Refund method(s). After `return_window_days` → manager PIN. **Exchange:** after choosing return lines, button "Exchange" opens POS with a credit equal to the refund; customer pays the difference, or gets the difference back. Saved as return + new sale linked by `exchange_sale_id`. Print a return slip.

### 5.11 Register session (day open/close)
- Open: opening cash.
- Cash in/out: amount + reason (e.g. "tea", "change from bank"). Cashier needs manager PIN.
- Close: system shows expected cash = opening + cash sales − cash refunds + cash in − cash out. User enters counted cash. Difference saved. Print **close report**: sales count, totals by payment method, discounts, returns, cash in/out, expected vs counted, difference.

### 5.12 Sales history
List with receipt no, time, cashier, total, payment methods, returned (yes/partly/no). Filters: date range, cashier, payment method. Detail view + reprint + "Return" button.

### 5.13 Online orders
Tabs with live counts: **To confirm (Pending) · Confirmed · Ready for pickup · With courier · Delivered · Returned (in transit back) · Return received · Duplicate · Fake · Cancelled · All**. Extra filter chips: Stock problem, High COD, Blacklisted phone.
Row: order no, date, customer, phone, city, items count, total, payment type, fake score badge, status, age (e.g. "3 h"). Bulk actions: change status (only allowed transitions), export CSV.
**Order detail:** customer block (name, phone with tap-to-call and WhatsApp link `https://wa.me/92XXXXXXXXXX`, address, city, customer history: orders/delivered/returned/refused, blacklist toggle), lines (with on hand now), fake score + reasons, duplicate link, status buttons (only allowed next steps), courier + tracking no fields, notes, full status history.

### 5.14 Customers
List: name, phone, city, orders, delivered, returned, refused, blacklisted. Detail: all orders (online + shop sales linked by phone). Blacklist / unblacklist with reason (audit).

### 5.15 Reports (date range, default today)
Shop sales (count, gross, discounts, net, returns, net after returns, by payment method, by cashier) · Top items (qty, revenue) · Gross profit (net sales − unit_cost_snapshot × qty) · Online orders by status, confirmation rate, delivery rate, return rate · Low stock list · Stock value (cost and price). Export CSV for every report.

### 5.16 Settings (owner)
Store profile (name, address, phone, NTN, receipt footer) · Rules (return window, cashier discount limit, low stock threshold, fake threshold, high COD amount) · Labels (size) · Users (invite by email, role, active, set/reset PIN) · Shopify connection (§7) · FBR (toggle shown disabled: "Coming later").

### 5.17 Sync problems
List of variants where our on hand ≠ Shopify available, with "Push our number" button and "Mark resolved". Also unknown SKUs from Shopify orders.

### 5.18 Audit log
Filter by user, action, date. Read-only.

### 5.19 BBP Admin (bbp_admin only)
Stores list (name, code, status, created, users count, last sale date) · Create store (name, short code, owner email → invites the owner) · Suspend/activate store · Open any store.

---

## 6. Stock rules

1. On hand changes only through `apply_stock_movement`.
2. POS sale: −qty per line. Return resellable: +qty. Return damaged: no change (logged on return line).
3. Online order created (webhook): −qty per line (`online_sale`). Status → Cancelled / Fake / Duplicate (cancel): +qty back (`online_cancel_restock`), **only once per order** (guard with a flag/check).
4. Online Return received = yes + resellable: +qty (`online_return_restock`). Damaged: no stock back.
5. After every movement for a Shopify-linked variant: add a `push_stock` job to `sync_queue` (merge duplicates for the same variant).
6. Negative stock is allowed only with manager PIN at POS, or from an online order (see stock_problem). Negative stock shows a red badge everywhere.
7. Nightly check: recompute on hand from movements; any difference → write to `sync_problems` with reason "ledger mismatch" and alert on Home.

---

## 7. Shopify integration

**Important fact (checked Dec 2026):** since 1 Jan 2026 Shopify no longer lets merchants create "custom apps" in the store admin. A new custom app is created in Shopify's **Dev Dashboard**, installed on the store, and the app gets an access token with the **client credentials grant** (client id + client secret → access token). The builder must read Shopify's current docs before coding this part and follow them.

### 7.1 Connect (Settings → Shopify)
Owner enters shop domain (`xxx.myshopify.com`), client id, client secret. Server saves the secret in Supabase Vault, requests a token, calls a test query (shop name + locations), lets the owner pick the Shopify location that holds stock, then registers webhooks: `orders/create`, `orders/updated`, `orders/cancelled`, `products/update` (and `app/uninstalled`). Tokens are refreshed automatically when expired. Use the latest stable Admin GraphQL API version.

Scopes needed (minimum): read_products, write_products, read_inventory, write_inventory, read_orders, read_locations. Ask only what is needed.

### 7.2 Stock master
**TillOrbit is the stock master.** Shopify shows what TillOrbit says.
- `push_stock` jobs set the Shopify "available" quantity of the linked inventory item at the chosen location to our on hand (if our on hand < 0, push 0).
- Jobs run within seconds after the change (server action triggers processing) and a scheduled runner retries failed jobs every minute (use Supabase scheduled jobs / pg_cron calling a secure endpoint, because the Vercel Hobby plan's cron is very limited — check current limits).
- Retry with backoff (1, 2, 5, 10, 30 min). After 5 failures → `sync_problems`.

### 7.3 Import and link
Button "Import from Shopify": reads all products and variants. For each Shopify variant:
- If its SKU matches a TillOrbit SKU or barcode → link (save ids).
- Else → create TillOrbit product/variant (color/size from Shopify options; if options are unclear put the full variant title in color and "—" in size), give it a new TillOrbit SKU, and **write the new SKU back to Shopify** so both match.
- Initial stock: owner chooses "Use Shopify quantities as starting stock" (creates `initial_import` movements) or "Start at 0 and do Stock in".
Show a summary (linked, created, skipped with reason).

### 7.4 Orders webhook
1. Verify the HMAC signature with the app's client secret. Invalid → 401, store nothing.
2. Save to `webhook_events` (dedupe by Shopify webhook id). Return 200 fast; process right after.
3. `orders/create`: create `online_orders` + lines (match by SKU, then barcode). Unknown SKU → line saved with variant null + `sync_problems` row. Normalize phone. Find/create customer. Apply stock movements (`online_sale`). If any line makes on hand < 0 → `stock_problem = true`. Run duplicate check, then fake check (§8.3, §8.4). Status = Pending, or Duplicate / Fake if detected.
4. `orders/cancelled`: if not already cancelled → status Cancelled + restock (once).
5. `orders/updated`: update address/phone/notes only; never move our status backwards automatically.
6. Shopify also changes its own stock when an order is placed. Our movement + push keeps both equal.

---

## 8. Online order statuses

### 8.1 Statuses
`pending` (To confirm) · `confirmed` · `ready_for_pickup` · `with_courier` · `delivered` · `returned` (courier is bringing it back) · `return_received` · `duplicate` · `fake` · `cancelled`.

### 8.2 Allowed changes (anything else is blocked, except owner "override" with a required note → audit)
| From | To |
|---|---|
| pending | confirmed, cancelled, duplicate, fake |
| duplicate | pending (not a duplicate), cancelled |
| fake | pending (not fake), cancelled |
| confirmed | ready_for_pickup, cancelled |
| ready_for_pickup | with_courier, cancelled |
| with_courier | delivered, returned (tracking no required before with_courier) |
| delivered | returned (late return) |
| returned | return_received |
| return_received | — (final; must set return_received yes/no + condition) |
| cancelled | — (final) |

Stock effects: entering `cancelled` (from any status before `with_courier`) restocks once. `duplicate` and `fake` do **not** restock by themselves (the order may be real); restock happens when it becomes `cancelled`. `return_received` with yes + resellable restocks. Customer counters update on delivered / returned / cancelled-after-confirm (refused).

Every change writes `order_status_history` and sets `status_changed_at`.

### 8.3 Duplicate check (on create)
Compare with this store's orders from the last 72 hours that are not cancelled:
- D1: same phone_normalized AND at least one same variant → duplicate.
- D2: same phone_normalized AND same total AND same normalized address (lowercase, spaces collapsed) within 24 h → duplicate.
New order → status `duplicate`, `duplicate_of` = the older order. Never cancel automatically. Buttons in detail: "Not a duplicate" (→ pending) and "Cancel duplicate" (→ cancelled).

### 8.4 Fake score (0–100, on create, recalculated when phone/address changes)
| Check | Points |
|---|---|
| Phone not a valid Pakistani mobile after normalizing (must be `03` + 9 digits) | +50 |
| Phone or customer blacklisted | +60 |
| Customer has ≥ 2 refused/returned orders | +40 |
| Name has fewer than 3 letters, digits only, or test words ("test", "abc", "asdf", "xyz") | +20 |
| Address shorter than 15 characters | +20 |
| Same variant qty > 5 in one order | +15 |
| COD total ≥ high_cod_amount | +10 |
Cap at 100. Reasons saved as text list. Score ≥ `fake_score_threshold` → status `fake` (suspected). Human decides: "Not fake" (→ pending) or "Cancel" (→ cancelled).

Phone normalizing: remove spaces, dashes, brackets; `+92` or `0092` or `92` prefix → `0`; result must be 11 digits starting `03`.

---

## 9. PostEx (Level 8 — later)
Fields `courier` and `tracking_no` exist now and are typed by hand in v1. At Level 8 the builder checks PostEx's current API docs and writes `docs/SPEC_POSTEX.md` (booking from Ready for pickup, airway bill print, tracking status sync → with_courier / delivered / returned) before building.

---

## 10. Edge cases (must be handled)
1. Same barcode scanned very fast twice → two units (that is correct); show a short highlight so the cashier sees qty 2.
2. Scanner sends Enter at the end of the code → treat as submit.
3. Two cashiers sell the last unit at the same time → row lock in `apply_stock_movement`; the second sale shows "Only 0 in stock" and needs manager PIN.
4. Shop sells the last unit while an online order for it arrives → online order gets `stock_problem = true`, shows on Home; Younus calls the customer.
5. Webhook delivered twice → ignored by `webhook_events` unique key.
6. Webhook arrives before product import → line saved with variant null + sync problem; after linking, a "Re-match" button links lines (no double stock movement).
7. Shopify is down / token expired → jobs retry; Home shows "Shopify connection problem" with last error; POS keeps working.
8. Price changed after a sale → old sales keep their old prices (snapshots).
9. Return of an item from an exchange → allowed against the new sale's receipt.
10. Return qty more than sold → blocked.
11. Refund more than paid → blocked.
12. Register closed with a held bill → allowed; held bill stays.
13. User removed from store → their sessions end; history keeps their name.
14. Store suspended → members cannot log in to it (message "Store suspended, contact BBP"); bbp_admin still can.
15. Product archived but has stock → blocked (adjust to 0 first).
16. Variant deleted on Shopify → link removed, sync problem created, our variant stays.
17. Two stores use the same SKU text → allowed (unique per store only).
18. Very long product names → cut with "…" on labels and receipts; full name on screens.
19. Wrong manager PIN 5 times → 10-minute lock.
20. Browser refresh during payment → sale is saved only when the transaction succeeds; a client-generated idempotency key prevents double sales on double-click or retry.
21. Time zone: "today" means today in Asia/Karachi, not UTC.
22. Order phone written in Urdu digits (۰۱۲۳…) → convert to 0–9 before normalizing.
23. Customer places a new order while an older one is still with courier → not a duplicate unless D1/D2 match.
24. Owner changes cashier discount limit → applies to new bills only.
25. Negative on hand → pushed to Shopify as 0.

---

## 11. Non-functional rules
- **Stack:** Next.js (App Router) + TypeScript (strict) + Tailwind CSS + shadcn/ui · Supabase (Postgres, Auth, RLS, Vault, Storage, scheduled jobs) · hosted on Vercel · tests with Vitest (unit) and Playwright (main flows).
- **Money:** integers only (PKR). One `formatPKR()` helper.
- **Speed:** POS scan → line under 300 ms on normal shop internet. Pages load under 2 s.
- **Security:** RLS everywhere; server-only secret key; Shopify HMAC verification; secrets only in env variables or Supabase Vault; no secrets in git, logs or the browser.
- **Reliability:** every multi-step write (sale, return, stock in, order create) is one DB transaction (Postgres function). Idempotency keys for sale, return and stock-in submits.
- **Backups:** nightly export of key tables to Supabase Storage (CSV) + a "Download backup" button for owner (free plans may not include backups — check current Supabase plan limits).
- **Devices:** POS on a laptop in Chrome; online orders screen works well on a phone.
- **Code quality:** migrations in `supabase/migrations`; generated DB types; no `any`; lint + typecheck + tests pass before every commit.
