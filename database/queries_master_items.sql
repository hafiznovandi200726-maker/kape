-- Dokumentasi parameter PostgreSQL: gunakan driver pg / PREPARE, bukan interpolasi string.
-- INSERT: $1 kategori, $2 nama, $3 harga, $4 deskripsi, $5 ketersediaan.
INSERT INTO master_items(category_id, name, price, description, is_available)
VALUES ($1, $2, $3, $4, $5) RETURNING *;

-- SELECT semua item beserta kategori menu.
SELECT m.*, c.name AS category_name FROM master_items m
JOIN menu_categories c ON c.id=m.category_id ORDER BY m.id DESC;

-- SELECT detail berdasarkan ID.
SELECT * FROM master_items WHERE id=$1;

-- SELECT filter kategori.
SELECT * FROM master_items WHERE category_id=$1 ORDER BY id;

-- SELECT pencarian nama literal, tanpa membedakan kapital.
SELECT * FROM master_items WHERE strpos(lower(name), lower($1)) > 0 ORDER BY id;

-- SELECT kombinasi kategori opsional dan pencarian.
SELECT * FROM master_items
WHERE ($1::integer IS NULL OR category_id=$1) AND strpos(lower(name), lower($2)) > 0 ORDER BY id;

-- UPDATE semua atribut yang dapat diedit.
UPDATE master_items SET category_id=$1, name=$2, price=$3, description=$4,
is_available=$5, updated_at=CURRENT_TIMESTAMP WHERE id=$6 RETURNING *;

-- DELETE hanya item tanpa detail transaksi; FK RESTRICT menjaga persaingan transaksi.
-- API juga memeriksa keberadaan dan relasi dalam transaksi dengan FOR UPDATE agar
-- membedakan 404 (tidak ada) dan 409 (sudah dipakai).
DELETE FROM master_items m WHERE m.id=$1
AND NOT EXISTS (SELECT 1 FROM transaction_details d WHERE d.item_id=m.id) RETURNING id;
