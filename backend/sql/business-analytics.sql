-- ====================================================================================
-- UAS BASIS DATA
-- ====================================================================================
-- Judul Proyek : Cafe DoiKu
-- Lab          : Belum dikonfirmasi
-- Anggota      : (NIM | Nama Lengkap)
--   1. 251401039 | Tengku Hafiz Novandi
--   2. 251401048 | Maria Mekaliani Br Sinulingga
--   3. 251401060 | Yehezkiel Saragih
--   4. 251401096 | Muzayyan Hafizh Nasution
--   5. 251401105 | Raduola Ginting
--   6. 251401129 | Dimas Daffa Fahreza
-- Ketua belum dikonfirmasi.
-- ====================================================================================
-- HASIL SIMULASI: 2 Desember 2026, database awal kosong, file SIM200.
-- Dihitung dengan SQLite setelah adaptasi ekspresi tanggal PostgreSQL.
-- Menu tambahan tanpa transaksi/ulasan tidak mengubah hasil.
-- PETUNJUK
--   - Minimal 10 query: OVERVIEW minimal 3, komponen lain minimal 1.
--   - QUERY 8 sampai 10 bebas: isi komponennya sendiri sesuai kebutuhan website.
--   - Lengkapi identitas lab, ketua, dan hasil query sebelum dikumpulkan.
--   - HASIL diisi dengan output query, maksimal 10 baris pertama.
--   - Query lebih dari 10 ditulis setelah QUERY 10 (lihat bagian paling bawah).
--   - Omzet dihitung dari orders.total dengan status completed, bukan laba atau arus kas.
--   - Query 1 sampai 3 menggunakan bulan berjalan; query lainnya seluruh riwayat.
--   - Sintaks PostgreSQL; tidak mengubah data.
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
-- 482000.00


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
-- 8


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
-- 60250.00


-- ------------------------------------------------------------------------------------
-- [QUERY 4] TREND
-- ------------------------------------------------------------------------------------
-- JUDUL   : Omzet penjualan harian
-- MASALAH : Pemilik ingin mengetahui perubahan omzet dari hari ke hari.

SELECT CAST(created_at AS DATE) AS tanggal,
       SUM(total) AS omzet
FROM orders
WHERE status = 'completed'
GROUP BY CAST(created_at AS DATE)
ORDER BY tanggal;

-- HASIL   :
-- tanggal | omzet
-- 2026-09-09 | 67000.00
-- 2026-09-15 | 28000.00
-- 2026-09-21 | 66000.00
-- 2026-09-24 | 23000.00
-- 2026-09-27 | 48000.00
-- 2026-09-30 | 51000.00
-- 2026-10-06 | 22000.00
-- 2026-10-09 | 39000.00
-- 2026-10-12 | 54000.00
-- 2026-10-15 | 100000.00


-- ------------------------------------------------------------------------------------
-- [QUERY 5] CATEGORY
-- ------------------------------------------------------------------------------------
-- JUDUL   : Kategori menu paling laris
-- MASALAH : Pemilik ingin mengetahui kategori menu yang paling diminati untuk memprioritaskan bahan baku.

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
-- Camilan | 21
-- Makanan | 19
-- Dessert | 18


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
-- Andi Pratama | 3
-- Rizky Nasution | 3
-- Nabila Putri | 3
-- Dinda Maharani | 2
-- Siti Aisyah | 2


-- ------------------------------------------------------------------------------------
-- [QUERY 7] STATUS OPERASIONAL
-- ------------------------------------------------------------------------------------
-- JUDUL   : Jumlah pesanan berdasarkan status
-- MASALAH : Admin ingin memantau jumlah pesanan pending, processing, completed, dan cancelled.

SELECT status, COUNT(*) AS jumlah_pesanan
FROM orders
GROUP BY status
ORDER BY jumlah_pesanan DESC;

-- HASIL   :
-- status | jumlah_pesanan
-- completed | 30
-- processing | 2
-- pending | 2
-- cancelled | 2


-- ------------------------------------------------------------------------------------
-- [QUERY 8] LAYANAN
-- ------------------------------------------------------------------------------------
-- JUDUL   : Perbandingan dine-in dan takeaway
-- MASALAH : Pemilik ingin mengetahui jenis layanan yang paling sering digunakan.

SELECT order_type AS jenis_pesanan,
       COUNT(*) AS jumlah_pesanan
FROM orders
WHERE status = 'completed'
GROUP BY order_type
ORDER BY jumlah_pesanan DESC;

-- HASIL   :
-- jenis_pesanan | jumlah_pesanan
-- dine_in | 20
-- takeaway | 10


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

