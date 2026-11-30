-- Baca data untuk demo; file ini tidak mengubah database.
SELECT m.id, m.name, c.name AS category_name, m.price, m.is_available
FROM master_items m JOIN menu_categories c ON c.id=m.category_id ORDER BY m.id;

SELECT count(*) AS total_items, count(DISTINCT category_id) AS total_categories FROM master_items;

SELECT c.name, count(m.id) AS total_items FROM menu_categories c
LEFT JOIN master_items m ON m.category_id=c.id GROUP BY c.id, c.name ORDER BY c.name;

-- Pilih satu item yang SUDAH dipakai untuk demonstrasi penolakan hapus.
SELECT DISTINCT m.id, m.name FROM master_items m
JOIN transaction_details d ON d.item_id=m.id ORDER BY m.id;

-- PK, FK, CHECK dan aksi referensial.
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE conrelid IN ('master_items'::regclass, 'menu_categories'::regclass,
  'transaction_details'::regclass) ORDER BY table_name, conname;

SELECT table_name, column_name, data_type, is_nullable, numeric_precision, numeric_scale
FROM information_schema.columns
WHERE table_schema='public' AND table_name IN ('master_items','menu_categories','transaction_details')
ORDER BY table_name, ordinal_position;
