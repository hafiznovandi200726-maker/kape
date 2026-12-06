-- ============================================================
-- 1. SQL OPERASIONAL SISI USER (PEMWEB - POSTGRESQL)
-- ============================================================

-- A. Menampilkan riwayat transaksi milik user yang sedang login
SELECT
    t.id,
    c.name AS jenis_pesanan,
    t.total_amount,
    t.status,
    t.created_at,
    COALESCE(
        STRING_AGG(mi.name || ' (x' || td.quantity || ')', ', ' ORDER BY td.id),
        '-'
    ) AS daftar_item
FROM transactions t
LEFT JOIN categories c ON c.id = t.category_id
LEFT JOIN transaction_details td ON td.transaction_id = t.id
LEFT JOIN master_items mi ON mi.id = td.item_id
WHERE t.user_id = $1
GROUP BY t.id, c.name, t.total_amount, t.status, t.created_at
ORDER BY t.created_at DESC, t.id DESC;

-- B. Edit profil pengguna (nama dan email)
UPDATE users
SET name = $1,
    email = $2,
    updated_at = CURRENT_TIMESTAMP
WHERE id = $3
RETURNING id, name, email, role, created_at, updated_at;

-- C. Batalkan pesanan user (wajib filter status = 'pending')
UPDATE transactions
SET status = 'cancelled'
WHERE id = $1
  AND user_id = $2
  AND status = 'pending'
RETURNING id, status, total_amount, created_at;


-- ============================================================
-- 2. QUERY ANALITIK UAS BASIS DATA (NO. 4)
-- ============================================================

-- Q-C Overview: Rata-rata nilai transaksi (mengecualikan yang dibatalkan)
SELECT
    COUNT(*) AS jumlah_transaksi_valid,
    ROUND(AVG(total_amount), 2) AS rata_rata_nilai_transaksi
FROM transactions
WHERE status <> 'cancelled';

-- Q-D Trend: Jumlah dan total omzet transaksi per bulan
SELECT
    EXTRACT(YEAR FROM created_at)::INTEGER AS tahun,
    EXTRACT(MONTH FROM created_at)::INTEGER AS bulan,
    TO_CHAR(created_at, 'YYYY-MM') AS periode,
    COUNT(*) AS jumlah_transaksi,
    SUM(total_amount) AS total_omzet
FROM transactions
WHERE status <> 'cancelled'
GROUP BY
    EXTRACT(YEAR FROM created_at),
    EXTRACT(MONTH FROM created_at),
    TO_CHAR(created_at, 'YYYY-MM')
ORDER BY tahun ASC, bulan ASC;