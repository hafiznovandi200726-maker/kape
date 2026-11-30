const express = require('express');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { parseId, parseItem } = require('../item-validation');
const { listCategories, listItems } = require('../catalog-read');

const router = express.Router();
router.use(authenticate, requireAdmin);
const selection = `SELECT m.*, c.name AS category_name FROM master_items m
  JOIN menu_categories c ON c.id = m.category_id`;
const usedMessage = 'Item tidak dapat dihapus karena sudah digunakan dalam transaksi.';

router.get('/categories', listCategories);
router.get('/', listItems());

router.param('id', (req, res, next, value) => {
  req.itemId = parseId(value);
  if (!req.itemId) return res.status(400).json({ error: 'ID item tidak valid.' });
  return next();
});

router.get('/:id', async (req, res) => {
  const { rows } = await pool.query(`${selection} WHERE m.id = $1`, [req.itemId]);
  if (!rows.length) return res.status(404).json({ error: 'Item tidak ditemukan.' });
  return res.json({ item: rows[0] });
});

async function saveItem(req, res, next) {
  const item = parseItem(req.body);
  if (!item) return res.status(400).json({ error: 'Nama (1–100 karakter), kategori, harga non-negatif (maksimal 2 desimal), deskripsi (maksimal 1000 karakter), dan ketersediaan harus valid.' });
  try {
    const values = [item.category_id, item.name, item.price, item.description, item.is_available];
    const sql = req.method === 'POST'
      ? `INSERT INTO master_items(category_id, name, price, description, is_available)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`
      : `UPDATE master_items SET category_id=$1, name=$2, price=$3, description=$4,
         is_available=$5, updated_at=CURRENT_TIMESTAMP WHERE id=$6 RETURNING *`;
    if (req.method === 'PUT') values.push(req.itemId);
    const { rows } = await pool.query(sql, values);
    if (!rows.length) return res.status(404).json({ error: 'Item tidak ditemukan.' });
    return res.status(req.method === 'POST' ? 201 : 200).json({ item: rows[0] });
  } catch (error) {
    if (error.code === '23503') return res.status(400).json({ error: 'Kategori tidak tersedia di database.' });
    if (error.code === '23505') return res.status(409).json({ error: 'Item bertentangan dengan data yang sudah ada.' });
    return next(error);
  }
}
router.post('/', saveItem);
router.put('/:id', saveItem);

router.delete('/:id', async (req, res, next) => {
  let connection;
  try {
    connection = await pool.connect();
    await connection.query('BEGIN');
    // Lock item; FK RESTRICT tetap melindungi jika ada transaksi bersamaan.
    const target = await connection.query('SELECT id FROM master_items WHERE id=$1 FOR UPDATE', [req.itemId]);
    if (!target.rows.length) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ error: 'Item tidak ditemukan.' });
    }
    const used = await connection.query('SELECT 1 FROM transaction_details WHERE item_id=$1 LIMIT 1', [req.itemId]);
    if (used.rows.length) {
      await connection.query('ROLLBACK');
      return res.status(409).json({ error: usedMessage });
    }
    await connection.query('DELETE FROM master_items WHERE id=$1', [req.itemId]);
    await connection.query('COMMIT');
    return res.json({ message: 'Item berhasil dihapus.' });
  } catch (error) {
    if (connection) await connection.query('ROLLBACK');
    if (error.code === '23503' || error.code === '23001') return res.status(409).json({ error: usedMessage });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
