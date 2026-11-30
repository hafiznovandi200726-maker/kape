-- Q-E Category: kategori menu paling laris berdasarkan unit pada transaksi completed.
-- Manfaat: prioritas stok bahan, promosi, dan kapasitas dapur berdasarkan volume penjualan.
-- Berbeda dari queries_no5.sql, yang menganalisis jenis pesanan, bukan kategori menu.
SELECT c.id AS category_id, c.name AS category_name, SUM(d.quantity) AS total_items_sold
FROM transactions t
JOIN transaction_details d ON d.transaction_id=t.id
JOIN master_items m ON m.id=d.item_id
JOIN menu_categories c ON c.id=m.category_id
WHERE t.status='completed'
GROUP BY c.id, c.name
ORDER BY total_items_sold DESC, c.id;

-- Q-I: item belum pernah tercatat di detail transaksi, termasuk pending/cancelled.
-- Manfaat: identifikasi menu yang perlu evaluasi harga, promosi, atau ketersediaan.
SELECT m.id AS item_id, m.name AS item_name, c.name AS category_name, m.price
FROM master_items m
JOIN menu_categories c ON c.id=m.category_id
LEFT JOIN transaction_details d ON d.item_id=m.id
WHERE d.id IS NULL
ORDER BY m.id;
