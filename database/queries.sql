-- INSERT user (password_hash harus berupa hasil bcrypt, jangan simpan password biasa).
INSERT INTO users (name, email, password_hash, role)
VALUES ($1, $2, $3, $4);

-- SELECT users tanpa mengembalikan hash password.
SELECT id, name, email, role, created_at FROM users WHERE id = $1;

-- UPDATE role user.
UPDATE users SET role = $1 WHERE id = $2;

-- DELETE user.
DELETE FROM users WHERE id = $1;

-- Q-F: lima pelanggan dengan total nilai transaksi selesai terbesar.
SELECT
  c.id,
  c.name,
  c.email,
  COALESCE(SUM(t.total_amount), 0) AS total_transaksi
FROM customers AS c
LEFT JOIN transactions AS t
  ON t.customer_id = c.id
  AND t.status = 'completed'
GROUP BY c.id, c.name, c.email
ORDER BY total_transaksi DESC, c.id ASC
LIMIT 5;

-- Q-J: jumlah pelanggan baru per bulan.
SELECT
  TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS bulan,
  COUNT(*) AS pelanggan_baru
FROM customers
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY bulan;
