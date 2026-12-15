-- Umar asked for a cloth/fabric stock type: a "thaan" (bolt, e.g. 32
-- meters) gets ONE barcode, like any other variant, but customers buy
-- any length off it (3m, 5.5m, etc). Stock and cart quantities for
-- these variants are counted in "decimeters" (tenths of a meter) so
-- the existing integer-only qty/on_hand columns keep working exactly
-- as they do for piece-counted stock — apply_stock_movement and
-- complete_sale need no changes at all, since from their point of view
-- "35 decimeters" is just a quantity, same as "35 shoes" would be.
-- `sale_price`/`cost_price` stay priced per METER for readability in
-- the UI; the POS/stock-in layer converts to a decimeter quantity and
-- a derived per-decimeter price before calling the existing functions.
create type unit_of_measure as enum ('piece', 'meter');

alter table products add column unit_of_measure unit_of_measure not null default 'piece';

-- A convenience default so a warehouse worker who always receives the
-- same kind of stock (e.g. always shoes, or always one fabric) isn't
-- forced to search for it every single time.
alter table stores add column default_stock_in_product_id uuid references products (id);
