-- Aman diulang; tidak mengubah item lama atau membuat transaksi fiktif.
BEGIN;
LOCK TABLE menu_categories, master_items IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF (SELECT count(*) FROM master_items) >= 10
     AND (SELECT count(DISTINCT category_id) FROM master_items) >= 3 THEN
    RETURN;
  END IF;
  INSERT INTO menu_categories(name) VALUES ('Makanan'), ('Minuman'), ('Dessert')
  ON CONFLICT DO NOTHING;
  INSERT INTO master_items(category_id, name, price, description)
  SELECT c.id, s.name, s.price, s.description
  FROM (VALUES
    ('Makanan', 'Nasi Goreng', 20000, 'Nasi goreng dengan telur dan sayuran'),
    ('Makanan', 'Ayam Bakar', 20000, 'Ayam bakar bumbu kecap'),
    ('Makanan', 'Mie Goreng', 18000, 'Mie goreng dengan sayuran'),
    ('Makanan', 'Kentang Goreng', 15000, 'Kentang goreng renyah'),
    ('Minuman', 'Kopi', 8000, 'Kopi hitam hangat'),
    ('Minuman', 'Es Teh', 5000, 'Teh manis dingin'),
    ('Minuman', 'Es Jeruk', 10000, 'Jeruk peras segar'),
    ('Minuman', 'Cokelat Hangat', 15000, 'Minuman cokelat hangat'),
    ('Dessert', 'Puding Cokelat', 12000, 'Puding cokelat dengan vla'),
    ('Dessert', 'Pisang Bakar', 15000, 'Pisang bakar cokelat keju')
  ) AS s(category, name, price, description)
  JOIN menu_categories c ON lower(c.name) = lower(s.category)
  WHERE NOT EXISTS (
    SELECT 1 FROM master_items m WHERE m.category_id = c.id AND lower(m.name) = lower(s.name)
  );
END $$;
COMMIT;
