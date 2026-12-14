-- Stores with a big catalog only see the first 20 products in the POS
-- quick-add grid (see 20261214070000_product_images.sql's DECISIONS.md
-- entry on the tile grid). Pinning lets the owner/manager choose which
-- products always show first, instead of whatever sorts alphabetically.
alter table products add column is_pinned boolean not null default false;
