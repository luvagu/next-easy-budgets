-- Run BEFORE migration 0002 (read-only). Both queries must return 0 rows.

-- 1. The CHECK (stock_qty >= 0) fails if any item has negative stock.
SELECT id, clerk_user_id, name, stock_qty FROM inventory_items WHERE stock_qty < 0;

-- 2. Nothing else: sku is a new nullable column, so the unique (user, sku)
--    constraint cannot clash with existing rows.
SELECT 'ok' AS note WHERE false;
