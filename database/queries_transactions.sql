BEGIN;

-- Buat transaksi
INSERT INTO transactions (
    user_id,
    total_amount,
    status,
    created_at
)
VALUES (
    1,
    0,
    'pending',
    CURRENT_TIMESTAMP
)
RETURNING id;
-- Tambahkan detail barang
INSERT INTO transaction_details (
    transaction_id,
    item_id,
    quantity,
    unit_price
)
SELECT
    51,
    id,
    2,
    price
FROM master_items
WHERE id = 1;

-- Hitung total dari detail transaksi
UPDATE transactions t
SET total_amount = (
    SELECT SUM(quantity * unit_price)
    FROM transaction_details d
    WHERE d.transaction_id = t.id
)
WHERE t.id = 51;

COMMIT;
SELECT
    t.id,
    u.name AS nama_user,
    t.created_at AS tanggal,
    t.status,
    t.total_amount AS total
FROM transactions t
JOIN users u ON u.id = t.user_id
ORDER BY t.created_at DESC;
SELECT
    t.id AS transaction_id,
    u.name AS nama_user,
    m.name AS nama_menu,
    d.quantity,
    d.unit_price,
    d.quantity * d.unit_price AS subtotal,
    t.status,
    t.total_amount
FROM transactions t
JOIN users u ON u.id = t.user_id
JOIN transaction_details d ON d.transaction_id = t.id
JOIN master_items m ON m.id = d.item_id
WHERE t.id = 1;

UPDATE transactions
SET status = 'completed'
WHERE id = 1
RETURNING *;

BEGIN;

DELETE FROM transaction_details
WHERE transaction_id = 1;

DELETE FROM transactions
WHERE id = 1;

COMMIT;


SELECT
    COALESCE(SUM(total_amount), 0) AS total_omzet
FROM transactions
WHERE status = 'completed'
AND created_at >= DATE_TRUNC('month', CURRENT_DATE)
AND created_at < DATE_TRUNC('month', CURRENT_DATE)
                  + INTERVAL '1 month';

SELECT
    COUNT(*) AS jumlah_transaksi
FROM transactions
WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE)
AND created_at < DATE_TRUNC('month', CURRENT_DATE)
                + INTERVAL '1 month';

                