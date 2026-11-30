-- ============================================================
-- BAGIAN NO.5 (PostgreSQL, mengikuti schema.sql + migration_categories.sql)
-- Tanda $1, $2 = parameter dari backend. Di pgAdmin ganti dengan nilai asli.
-- ============================================================

-- ---------- A. CRUD KATEGORI ----------
INSERT INTO categories (name) VALUES ($1);

SELECT c.id, c.name, COUNT(t.id) AS jumlah_transaksi
FROM categories AS c
LEFT JOIN transactions AS t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.name;

UPDATE categories SET name = $1 WHERE id = $2;

-- GAGAL (error 23503) bila kategori masih dipakai transactions (ON DELETE RESTRICT)
DELETE FROM categories WHERE id = $1;


-- ---------- B. VERIFIKASI DUMMY DATA (jalankan setelah semua seed masuk) ----------
SELECT COUNT(*) AS jumlah_customers FROM customers;            -- >= 10
SELECT COUNT(*) AS jumlah_transactions FROM transactions;       -- >= 50

SELECT TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS bulan, COUNT(*) AS jumlah
FROM transactions
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY bulan;                                                 -- >= 3 bulan, ada 2026-12

SELECT k.name AS kategori, COUNT(*) AS jumlah
FROM transactions AS t
JOIN categories AS k ON k.id = t.category_id
GROUP BY k.name;                                                -- >= 3 baris

SELECT status, COUNT(*) AS jumlah
FROM transactions
GROUP BY status;                                                -- >= 3 baris

SELECT COUNT(*) AS tertahan
FROM transactions
WHERE status = 'pending' AND created_at < NOW() - INTERVAL '2 days';   -- harus > 0 (bahan Q-G)

SELECT COUNT(*) AS tanpa_kategori FROM transactions WHERE category_id IS NULL;  -- harus 0


-- ---------- C. QUERY MILIK NO.5 ----------

-- [Q-G] STATUS OPERASIONAL
-- JUDUL   : Transaksi berstatus pending lebih dari 2 hari
-- MASALAH : Admin ingin tahu pesanan yang tertahan dan perlu segera ditindaklanjuti
SELECT t.id,
       c.name AS pelanggan,
       t.total_amount,
       t.status,
       t.created_at,
       (CURRENT_DATE - t.created_at::date) AS hari_tertahan
FROM transactions AS t
JOIN customers AS c ON c.id = t.customer_id
WHERE t.status = 'pending'
  AND t.created_at < NOW() - INTERVAL '2 days'
ORDER BY t.created_at ASC
LIMIT 10;

-- [Q-H] BEBAS
-- JUDUL   : Distribusi transaksi per status beserta nilainya
-- MASALAH : Pemilik ingin tahu proporsi transaksi selesai, tertunda, dan dibatalkan
SELECT status,
       COUNT(*) AS jumlah_transaksi,
       COALESCE(SUM(total_amount), 0) AS total_nilai,
       ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 1) AS persen
FROM transactions
GROUP BY status
ORDER BY jumlah_transaksi DESC;

-- [Q-E] CATEGORY (disarankan dipegang No.5 karena butuh tabel categories)
-- JUDUL   : Jenis pesanan paling laris
-- MASALAH : Pemilik ingin tahu jenis pesanan (dine in/take away/delivery) yang paling banyak dan paling menguntungkan
SELECT k.name AS kategori,
       COUNT(t.id) AS jumlah_transaksi_selesai,
       COALESCE(SUM(t.total_amount), 0) AS total_omzet
FROM categories AS k
LEFT JOIN transactions AS t
  ON t.category_id = k.id AND t.status = 'completed'
GROUP BY k.id, k.name
ORDER BY jumlah_transaksi_selesai DESC;