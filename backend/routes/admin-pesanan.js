const express = require('express');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);

async function listPesanan(client) {
  const { rows } = await client.query(
    `
    SELECT
      p.id_pesanan,
      p.nama_pelanggan,
      p.email,
      p.nomor_telepon,
      p.tanggal_pesanan,
      p.total_harga,
      p.metode_pembayaran,
      p.status_pesanan,
      COALESCE(
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'id_detail', d.id_detail,
            'id_menu', d.id_menu,
            'nama_menu', d.nama_menu,
            'harga', d.harga,
            'jumlah', d.jumlah,
            'subtotal', d.subtotal
          )
          ORDER BY d.id_detail
        ) FILTER (WHERE d.id_detail IS NOT NULL),
        '[]'::json
      ) AS items
    FROM public.pesanan p
    LEFT JOIN public.detail_pesanan d ON d.id_pesanan = p.id_pesanan
    GROUP BY p.id_pesanan
    ORDER BY p.tanggal_pesanan DESC, p.id_pesanan DESC
    `
  );
  return rows;
}

async function deletePesananById(client, idPesanan) {
  const existing = await client.query(
    `
    SELECT id_pesanan
    FROM public.pesanan
    WHERE id_pesanan = $1
    FOR UPDATE
    `,
    [idPesanan]
  );

  if (existing.rows.length === 0) {
    return false;
  }

  const orderCode = `DK-${idPesanan}`;
  const orderRes = await client.query(
    `
    SELECT id
    FROM public.orders
    WHERE order_code = $1
    FOR UPDATE
    `,
    [orderCode]
  );

  if (orderRes.rows.length > 0) {
    const orderId = orderRes.rows[0].id;
    await client.query('DELETE FROM public.payments WHERE order_id = $1', [orderId]);
    await client.query('DELETE FROM public.order_items WHERE order_id = $1', [orderId]);
    await client.query('DELETE FROM public.orders WHERE id = $1', [orderId]);
  }

  await client.query('DELETE FROM public.detail_pesanan WHERE id_pesanan = $1', [idPesanan]);
  await client.query('DELETE FROM public.pesanan WHERE id_pesanan = $1', [idPesanan]);

  return true;
}

// GET /api/admin/pesanan
router.get('/', async (req, res, next) => {
  try {
    const transactions = await listPesanan(pool);
    return res.json({ transactions });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/admin/pesanan/:id
router.delete('/:id', async (req, res, next) => {
  const rawId = String(req.params.id ?? '');
  if (!/^\d+$/.test(rawId) || BigInt(rawId) <= 0n) {
    return res.status(400).json({ error: 'ID pesanan tidak valid.' });
  }

  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    const deleted = await deletePesananById(client, rawId);
    if (!deleted) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Riwayat transaksi tidak ditemukan.' });
    }

    await client.query('COMMIT');
    transactionStarted = false;

    return res.json({ message: 'Riwayat transaksi berhasil dihapus.' });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query('ROLLBACK').catch(() => {});
    }
    return next(error);
  } finally {
    if (client) {
      client.release();
    }
  }
});

router.listPesanan = listPesanan;
router.deletePesananById = deletePesananById;

module.exports = router;
