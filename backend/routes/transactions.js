
const express = require('express');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const validStatuses = new Set([
  'pending',
  'processing',
  'completed',
  'cancelled',
]);

router.use(authenticate, requireAdmin);

// Memeriksa ID positif.
function validId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0;
}

// Memeriksa format tanggal YYYY-MM-DD.
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

// Memeriksa data item yang dikirim frontend.
function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return 'Minimal harus ada satu item transaksi.';
  }

  const usedIds = new Set();

  for (const item of items) {
    if (
      !validId(item.item_id) ||
      !Number.isInteger(Number(item.quantity)) ||
      Number(item.quantity) < 1
    ) {
      return 'Setiap item harus memiliki item_id dan quantity yang valid.';
    }

    if (usedIds.has(Number(item.item_id))) {
      return 'Item yang sama tidak boleh dikirim lebih dari satu kali.';
    }

    usedIds.add(Number(item.item_id));
  }

  return null;
}

// Mengambil harga langsung dari master_items dan menyimpan detail.
async function saveDetails(connection, transactionId, items) {
  const itemIds = items.map((item) => Number(item.item_id));

  const { rows: masterItems } = await connection.query(
    `SELECT id, price
     FROM master_items
     WHERE id = ANY($1::int[])
       AND is_available = TRUE`,
    [itemIds],
  );

  if (masterItems.length !== items.length) {
    const error = new Error('Ada menu yang tidak ditemukan atau tidak tersedia.');
    error.status = 400;
    throw error;
  }

  const itemMap = new Map(
    masterItems.map((item) => [Number(item.id), item]),
  );

  for (const item of items) {
    const master = itemMap.get(Number(item.item_id));

    await connection.query(
      `INSERT INTO transaction_details
       (transaction_id, item_id, quantity, unit_price)
       VALUES ($1, $2, $3, $4)`,
      [
        transactionId,
        Number(item.item_id),
        Number(item.quantity),
        master.price,
      ],
    );
  }

  // Total dihitung PostgreSQL berdasarkan detail transaksi.
  await connection.query(
    `UPDATE transactions
     SET total_amount = (
       SELECT COALESCE(SUM(quantity * unit_price), 0)
       FROM transaction_details
       WHERE transaction_id = $1
     )
     WHERE id = $1`,
    [transactionId],
  );
}

// GET /api/admin/transactions
// Daftar transaksi + filter status/tanggal + pagination.
router.get('/', async (req, res, next) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const { status, start_date: startDate, end_date: endDate } = req.query;

  if (
    !Number.isInteger(page) || page < 1 ||
    !Number.isInteger(limit) || limit < 1 || limit > 100
  ) {
    return res.status(400).json({
      error: 'page harus positif dan limit harus antara 1 sampai 100.',
    });
  }

  if (status && !validStatuses.has(status)) {
    return res.status(400).json({ error: 'Status transaksi tidak valid.' });
  }

  if (startDate && !validDate(startDate)) {
    return res.status(400).json({ error: 'Format start_date harus YYYY-MM-DD.' });
  }

  if (endDate && !validDate(endDate)) {
    return res.status(400).json({ error: 'Format end_date harus YYYY-MM-DD.' });
  }

  if (startDate && endDate && startDate > endDate) {
    return res.status(400).json({
      error: 'start_date tidak boleh lebih besar dari end_date.',
    });
  }

  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`t.status = $${values.length}`);
  }

  if (startDate) {
    values.push(startDate);
    conditions.push(`t.created_at >= $${values.length}::date`);
  }

  if (endDate) {
    values.push(endDate);
    conditions.push(
      `t.created_at < ($${values.length}::date + INTERVAL '1 day')`,
    );
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  try {
    const countResult = await pool.query(
      `SELECT COUNT(*) AS total
       FROM transactions t
       ${where}`,
      values,
    );

    const offset = (page - 1) * limit;
    const listValues = [...values, limit, offset];

    const { rows } = await pool.query(
      `SELECT
         t.id,
         t.user_id,
         u.name AS user_name,
         t.customer_id,
         t.category_id,
         c.name AS order_category,
         t.total_amount,
         t.status,
         t.created_at,
         COUNT(td.id)::INTEGER AS total_items
       FROM transactions t
       LEFT JOIN users u ON u.id = t.user_id
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN transaction_details td ON td.transaction_id = t.id
       ${where}
       GROUP BY t.id, u.name, c.name
       ORDER BY t.created_at DESC, t.id DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      listValues,
    );

    return res.json({
      transactions: rows,
      page,
      limit,
      total: Number(countResult.rows[0].total),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/admin/transactions/:id
// Detail transaksi beserta user, kategori, dan item.
router.get('/:id', async (req, res, next) => {
  const id = Number(req.params.id);

  if (!validId(id)) {
    return res.status(400).json({ error: 'ID transaksi tidak valid.' });
  }

  try {
    const { rows: transactions } = await pool.query(
      `SELECT
         t.id,
         t.user_id,
         u.name AS user_name,
         u.email AS user_email,
         t.customer_id,
         t.category_id,
         c.name AS order_category,
         t.total_amount,
         t.status,
         t.created_at
       FROM transactions t
       LEFT JOIN users u ON u.id = t.user_id
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.id = $1`,
      [id],
    );

    if (transactions.length === 0) {
      return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    }

    const { rows: items } = await pool.query(
      `SELECT
         td.id,
         td.item_id,
         mi.name AS item_name,
         td.quantity,
         td.unit_price,
         (td.quantity * td.unit_price) AS subtotal
       FROM transaction_details td
       JOIN master_items mi ON mi.id = td.item_id
       WHERE td.transaction_id = $1
       ORDER BY td.id`,
      [id],
    );

    return res.json({
      transaction: transactions[0],
      items,
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/admin/transactions
// Membuat transaksi baru.
router.post('/', async (req, res, next) => {
  const { category_id: categoryId, customer_id: customerId, items } = req.body || {};

  const itemError = validateItems(items);

  if (itemError) {
    return res.status(400).json({ error: itemError });
  }

  if (categoryId != null && !validId(categoryId)) {
    return res.status(400).json({ error: 'category_id tidak valid.' });
  }

  if (customerId != null && !validId(customerId)) {
    return res.status(400).json({ error: 'customer_id tidak valid.' });
  }

  let connection;

  try {
    connection = await pool.connect();
    await connection.query('BEGIN');

    const { rows } = await connection.query(
      `INSERT INTO transactions
       (user_id, customer_id, category_id, total_amount, status)
       VALUES ($1, $2, $3, 0, 'pending')
       RETURNING id`,
      [req.user.id, customerId || null, categoryId || null],
    );

    const transactionId = rows[0].id;

    await saveDetails(connection, transactionId, items);

    const { rows: result } = await connection.query(
      `SELECT id, user_id, customer_id, category_id,
              total_amount, status, created_at
       FROM transactions
       WHERE id = $1`,
      [transactionId],
    );

    await connection.query('COMMIT');

    return res.status(201).json({
      message: 'Transaksi berhasil dibuat.',
      transaction: result[0],
    });
  } catch (error) {
    if (connection) await connection.query('ROLLBACK');
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

// PUT /api/admin/transactions/:id
// Mengganti kategori, customer, dan seluruh daftar item transaksi.
router.put('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  const {
    category_id: categoryId,
    customer_id: customerId,
    items,
  } = req.body || {};

  if (!validId(id)) {
    return res.status(400).json({ error: 'ID transaksi tidak valid.' });
  }

  const itemError = validateItems(items);

  if (itemError) {
    return res.status(400).json({ error: itemError });
  }

  if (categoryId != null && !validId(categoryId)) {
    return res.status(400).json({ error: 'category_id tidak valid.' });
  }

  if (customerId != null && !validId(customerId)) {
    return res.status(400).json({ error: 'customer_id tidak valid.' });
  }

  let connection;

  try {
    connection = await pool.connect();
    await connection.query('BEGIN');

    const { rows } = await connection.query(
      'SELECT id FROM transactions WHERE id = $1 FOR UPDATE',
      [id],
    );

    if (rows.length === 0) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    }

    await connection.query(
      `UPDATE transactions
       SET category_id = $1, customer_id = $2
       WHERE id = $3`,
      [categoryId || null, customerId || null, id],
    );

    await connection.query(
      'DELETE FROM transaction_details WHERE transaction_id = $1',
      [id],
    );

    await saveDetails(connection, id, items);

    const { rows: updated } = await connection.query(
      `SELECT id, user_id, customer_id, category_id,
              total_amount, status, created_at
       FROM transactions
       WHERE id = $1`,
      [id],
    );

    await connection.query('COMMIT');

    return res.json({
      message: 'Transaksi berhasil diperbarui.',
      transaction: updated[0],
    });
  } catch (error) {
    if (connection) await connection.query('ROLLBACK');
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

// PATCH /api/admin/transactions/:id/status
// Mengubah status transaksi.
router.patch('/:id/status', async (req, res, next) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};

  if (!validId(id) || !validStatuses.has(status)) {
    return res.status(400).json({
      error: 'ID atau status transaksi tidak valid.',
    });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE transactions
       SET status = $1
       WHERE id = $2
       RETURNING id, status, total_amount, created_at`,
      [status, id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    }

    return res.json({
      message: 'Status transaksi berhasil diubah.',
      transaction: rows[0],
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/admin/transactions/:id
// Hapus detail terlebih dahulu karena FK menggunakan ON DELETE RESTRICT.
router.delete('/:id', async (req, res, next) => {
  const id = Number(req.params.id);

  if (!validId(id)) {
    return res.status(400).json({ error: 'ID transaksi tidak valid.' });
  }

  let connection;

  try {
    connection = await pool.connect();
    await connection.query('BEGIN');

    const { rows } = await connection.query(
      'SELECT id FROM transactions WHERE id = $1 FOR UPDATE',
      [id],
    );

    if (rows.length === 0) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    }

    await connection.query(
      'DELETE FROM transaction_details WHERE transaction_id = $1',
      [id],
    );

    await connection.query(
      'DELETE FROM transactions WHERE id = $1',
      [id],
    );

    await connection.query('COMMIT');

    return res.json({ message: 'Transaksi berhasil dihapus.' });
  } catch (error) {
    if (connection) await connection.query('ROLLBACK');
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
