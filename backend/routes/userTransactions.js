const express = require('express');
const pool = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/transactions/my -> Riwayat pesanan milik user yang login
router.get('/my', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         t.id,
         t.category_id,
         c.name AS order_category,
         t.total_amount,
         t.status,
         t.created_at,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'item_id', td.item_id,
               'item_name', mi.name,
               'quantity', td.quantity,
               'unit_price', td.unit_price
             ) ORDER BY td.id
           ) FILTER (WHERE td.id IS NOT NULL),
           '[]'::json
         ) AS items
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN transaction_details td ON td.transaction_id = t.id
       LEFT JOIN master_items mi ON mi.id = td.item_id
       WHERE t.user_id = $1
       GROUP BY t.id, c.name
       ORDER BY t.created_at DESC, t.id DESC`,
      [req.user.id],
    );
    return res.json({ transactions: rows });
  } catch (error) {
    return next(error);
  }
});

// POST /api/transactions -> Buat pesanan baru oleh user
router.post('/', async (req, res, next) => {
  const { category_id: categoryId, items } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Keranjang pesanan tidak boleh kosong.' });
  }

  const parsedCategoryId = Number(categoryId);
  if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
    return res.status(400).json({ error: 'Pilih jenis pesanan (Dine In / Take Away / Delivery).' });
  }

  for (const item of items) {
    if (!Number.isInteger(Number(item.item_id)) || Number(item.item_id) <= 0 || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
      return res.status(400).json({ error: 'Item dan jumlah pesanan tidak valid.' });
    }
  }

  let connection;
  try {
    connection = await pool.connect();
    await connection.query('BEGIN');

    const itemIds = items.map((i) => Number(i.item_id));
    const { rows: masterItems } = await connection.query(
      'SELECT id, price FROM master_items WHERE id = ANY($1::int[]) AND is_available = TRUE',
      [itemIds],
    );

    if (masterItems.length !== items.length) {
      await connection.query('ROLLBACK');
      return res.status(400).json({ error: 'Ada menu yang tidak tersedia.' });
    }

    const { rows: txRows } = await connection.query(
      `INSERT INTO transactions (user_id, category_id, total_amount, status)
       VALUES ($1, $2, 0, 'pending')
       RETURNING id`,
      [req.user.id, parsedCategoryId],
    );
    const transactionId = txRows[0].id;
    const priceMap = new Map(masterItems.map((m) => [Number(m.id), m.price]));

    for (const item of items) {
      await connection.query(
        `INSERT INTO transaction_details (transaction_id, item_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [transactionId, Number(item.item_id), Number(item.quantity), priceMap.get(Number(item.item_id))],
      );
    }

    const { rows: finalTx } = await connection.query(
      `UPDATE transactions
       SET total_amount = (
         SELECT COALESCE(SUM(quantity * unit_price), 0)
         FROM transaction_details
         WHERE transaction_id = $1
       )
       WHERE id = $1
       RETURNING id, user_id, category_id, total_amount, status, created_at`,
      [transactionId],
    );

    await connection.query('COMMIT');
    return res.status(201).json({ message: 'Pesanan berhasil dibuat!', transaction: finalTx[0] });
  } catch (error) {
    if (connection) await connection.query('ROLLBACK');
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

// PATCH /api/transactions/:id/cancel -> Batalkan pesanan berstatus pending
router.patch('/:id/cancel', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID transaksi tidak valid.' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE transactions
       SET status = 'cancelled'
       WHERE id = $1 AND user_id = $2 AND status = 'pending'
       RETURNING id, status, total_amount, created_at`,
      [id, req.user.id],
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'Pesanan tidak ditemukan atau sudah diproses sehingga tidak dapat dibatalkan.' });
    }

    return res.json({ message: 'Pesanan berhasil dibatalkan.', transaction: rows[0] });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;