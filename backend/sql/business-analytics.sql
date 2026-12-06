-- ====================================================================================
-- UAS BASIS DATA
-- ====================================================================================
-- Judul Proyek : Cafe DoiKu
-- Lab          : Lab 5 dan 6
-- Anggota      : (NIM | Nama Lengkap)
--   1. [251401105 | Raduola Ginting] (Ketua)
--   2. [251401039 | Tengku Hafiz Novandi]
--   3. [251401048 | Maria Mekaliani Br Sinulingga]
--   4. [251401060 | Yehezkiel Saragih]
--   5. [251401096 | Muzayyan Hafizh Nasution]
--   6. [251401129 | Dimas Daffa Fahreza]
-- ====================================================================================

-- PETUNJUK
--   - Minimal 10 query: OVERVIEW minimal 3, komponen lain minimal 1.
--   - QUERY 8 sampai 10 bebas: isi komponennya sendiri sesuai kebutuhan website.
--   - Lengkapi identitas lab, ketua, dan hasil query sebelum dikumpulkan.
--   - HASIL diisi dengan output query, maksimal 10 baris pertama.
--   - Query lebih dari 10 ditulis setelah QUERY 10 (lihat bagian paling bawah).
-- ====================================================================================


-- ------------------------------------------------------------------------------------
-- [QUERY 1] OVERVIEW
-- ------------------------------------------------------------------------------------
-- JUDUL   : Total omzet bulan ini
-- MASALAH : Pemilik ingin mengetahui omzet pesanan selesai pada bulan berjalan.

SELECT COALESCE(SUM(total), 0) AS total_omzet
FROM orders
WHERE status = 'completed'
  AND created_at >= DATE_TRUNC('month', CURRENT_DATE)
  AND created_at < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month';

-- HASIL   :
-- total_omzet
-- 818000.00


-- ------------------------------------------------------------------------------------
-- [QUERY 2] OVERVIEW
-- ------------------------------------------------------------------------------------
-- JUDUL   : Jumlah pesanan selesai bulan ini
-- MASALAH : Pemilik ingin mengetahui jumlah transaksi yang berhasil diselesaikan bulan ini.

SELECT COUNT(*) AS jumlah_pesanan
FROM orders
WHERE status = 'completed'
  AND created_at >= DATE_TRUNC('month', CURRENT_DATE)
  AND created_at < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month';

-- HASIL   :
-- jumlah_pesanan
-- 18


-- ------------------------------------------------------------------------------------
-- [QUERY 3] OVERVIEW
-- ------------------------------------------------------------------------------------
-- JUDUL   : Rata-rata nilai transaksi bulan ini
-- MASALAH : Pemilik ingin mengetahui rata-rata belanja pelanggan per transaksi selesai.

SELECT ROUND(AVG(total), 2) AS rata_rata_transaksi
FROM orders
WHERE status = 'completed'
  AND created_at >= DATE_TRUNC('month', CURRENT_DATE)
  AND created_at < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month';

-- HASIL   :
-- rata_rata_transaksi
-- 45444.44


-- ------------------------------------------------------------------------------------
-- [QUERY 4] TREND
-- ------------------------------------------------------------------------------------
-- JUDUL   : Omzet penjualan bulanan
-- MASALAH : Pemilik ingin mengetahui perubahan omzet dari hari ke hari.

SELECT
    EXTRACT(MONTH FROM created_at) AS bulan,
    SUM(total) AS omzet
FROM orders
WHERE status = 'completed'
GROUP BY EXTRACT(MONTH FROM created_at)
ORDER BY bulan;

-- HASIL   :
-- bulan | omzet
-- 9     | 283000.00
-- 10    | 499000.00
-- 11    | 574000.00
-- 12    | 818000.00


-- ------------------------------------------------------------------------------------
-- [QUERY 5] CATEGORY
-- ------------------------------------------------------------------------------------
-- JUDUL   : Kategori menu paling laris
-- MASALAH : Pemilik ingin mengetahui kategori menu yang paling diminati untuk memprioritaskan bahan baku dan stok.

SELECT c.name AS nama_kategori,
       SUM(oi.quantity) AS jumlah_terjual
FROM categories c
JOIN products p ON c.id = p.category_id
JOIN order_items oi ON p.id = oi.product_id
JOIN orders o ON oi.order_id = o.id
WHERE o.status = 'completed'
GROUP BY c.id, c.name
ORDER BY jumlah_terjual DESC, c.id;

-- HASIL   :
-- nama_kategori | jumlah_terjual
-- Makanan | 25
-- Camilan | 24
-- Dessert | 23
-- Minuman | 20


-- ------------------------------------------------------------------------------------
-- [QUERY 6] PERFORMANCE
-- ------------------------------------------------------------------------------------
-- JUDUL   : Lima pelanggan paling sering memesan
-- MASALAH : Pemilik ingin mengetahui pelanggan yang layak dipertimbangkan untuk reward.

SELECT c.name AS nama_pelanggan,
       COUNT(o.id) AS jumlah_pesanan
FROM customers c
JOIN orders o ON c.id = o.customer_id
WHERE o.status = 'completed'
GROUP BY c.id, c.name
ORDER BY jumlah_pesanan DESC, c.id
LIMIT 5;

-- HASIL   :
-- nama_pelanggan | jumlah_pesanan
-- Andi Pratama   | 6
-- Rizky Nasution | 5
-- Nabila Putri   | 5
-- Dinda Maharani | 4
-- Siti Aisyah    | 4


-- ------------------------------------------------------------------------------------
-- [QUERY 7] STATUS OPERASIONAL
-- ------------------------------------------------------------------------------------
-- JUDUL   : Pesanan belum selesai lebih dari 2 hari
-- MASALAH : Admin ingin mengetahui pesanan berstatus pending atau processing yang tertahan lebih dari 2 hari agar segera ditindaklanjuti

SELECT id,
       order_code,
       status,
       created_at,
       ROUND((EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400)::numeric, 1) AS hari_tertahan
FROM orders
WHERE status IN ('pending', 'processing')
  AND NOW() - created_at > INTERVAL '2 days'
ORDER BY created_at ASC;

-- HASIL   :
-- 35 | SIM200-DK-03... | processing | 2026-09-12 11:58:00 | 83.2
-- 33 | SIM200-DK-03... | pending    | 2026-09-18 20:44:00 | 76.8
-- 18 | SIM200-DK-01... | processing | 2026-11-02 16:59:00 | 31.9
-- 15 | SIM200-DK-01... | pending    | 2026-11-11 13:38:00 | 23.1


-- ------------------------------------------------------------------------------------
-- [QUERY 8] LAYANAN
-- ------------------------------------------------------------------------------------
-- JUDUL   : Distribusi pesanan per status
-- MASALAH : Pemilik dan admin ingin melihat sebaran jumlah pesanan di tiap status alur transaksi

SELECT status,
       COUNT(*) AS jumlah_pesanan
FROM orders
GROUP BY status
ORDER BY jumlah_pesanan DESC, status;

-- HASIL   :
-- completed | 43
-- cancelled | 3
-- pending   | 3
-- processing| 2


-- ------------------------------------------------------------------------------------
-- [QUERY 9] PEMBAYARAN
-- ------------------------------------------------------------------------------------
-- JUDUL   : Metode pembayaran paling populer
-- MASALAH : Pemilik ingin mengetahui metode pembayaran yang paling banyak digunakan pada pembayaran berhasil.

SELECT method AS metode_pembayaran,
       COUNT(*) AS jumlah_pembayaran
FROM payments
WHERE status = 'paid'
GROUP BY method
ORDER BY jumlah_pembayaran DESC;

-- HASIL   :
-- metode_pembayaran | jumlah_pembayaran
-- qris | 16
-- transfer | 7
-- cash | 7


-- ------------------------------------------------------------------------------------
-- [QUERY 10] KEPUASAN PELANGGAN
-- ------------------------------------------------------------------------------------
-- JUDUL   : Menu dengan rating tertinggi
-- MASALAH : Pemilik ingin mengetahui menu dengan penilaian terbaik berdasarkan ulasan pelanggan.

SELECT p.name AS nama_menu,
       ROUND(AVG(r.rating), 2) AS rata_rata_rating,
       COUNT(r.id) AS jumlah_ulasan
FROM products p
JOIN reviews r ON p.id = r.product_id
GROUP BY p.id, p.name
ORDER BY rata_rata_rating DESC, jumlah_ulasan DESC, p.id;

-- HASIL   :
-- nama_menu | rata_rata_rating | jumlah_ulasan
-- Kentang Goreng | 5.00 | 2
-- Brownies | 5.00 | 2
-- Mie Goreng | 4.50 | 2
-- Matcha Latte | 4.00 | 1
-- Pisang Goreng | 4.00 | 1
-- Puding Cokelat | 3.67 | 3
-- Kopi Susu | 3.33 | 3
-- Nasi Goreng | 3.00 | 1
-- Ayam Geprek | 3.00 | 1