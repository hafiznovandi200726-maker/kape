
-- 1. Periksa jumlah transaksi
SELECT COUNT(*) AS total_transaksi
FROM transactions;

-- 2. Periksa distribusi transaksi per bulan
SELECT
    TO_CHAR(created_at, 'YYYY-MM') AS bulan,
    COUNT(*) AS jumlah_transaksi
FROM transactions
GROUP BY TO_CHAR(created_at, 'YYYY-MM')
ORDER BY bulan;

-- 3. Periksa distribusi status
SELECT
    status,
    COUNT(*) AS jumlah
FROM transactions
GROUP BY status
ORDER BY status;

-- 4. Periksa transaksi pending dan processing
-- yang lebih dari 2 hari lalu
SELECT
    id,
    user_id,
    created_at,
    status,
    total_amount
FROM transactions
WHERE status IN ('pending', 'processing')
AND created_at < CURRENT_TIMESTAMP - INTERVAL '2 days'
ORDER BY created_at;

-- 5. Periksa transaksi beserta nama user
SELECT
    t.id,
    u.name,
    t.created_at,
    t.status,
    t.total_amount
FROM transactions t
JOIN users u ON u.id = t.user_id
ORDER BY t.id;

-- 6. Periksa index
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'transactions';
