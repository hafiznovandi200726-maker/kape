
const express = require('express');
const pool = require('../db');
const { validatePesananPayload } = require('../validation');

const router = express.Router();

async function upsertCustomer(client, { namaPelanggan, email, nomorTelepon }) {
  const existing = await client.query(
    `
    SELECT id
    FROM public.customers
    WHERE LOWER(email) = LOWER($1)
    ORDER BY id
    LIMIT 1
    `,
    [email]
  );

  if (existing.rows.length > 0) {
    const customerId = existing.rows[0].id;
    await client.query(
      `
      UPDATE public.customers
      SET name = $1,
          phone = $2
      WHERE id = $3
      `,
      [namaPelanggan, nomorTelepon, customerId]
    );
    return customerId;
  }

  const inserted = await client.query(
    `
    INSERT INTO public.customers (name, email, phone)
    VALUES ($1, $2, $3)
    RETURNING id
    `,
    [namaPelanggan, email, nomorTelepon]
  );
  return inserted.rows[0].id;
}

async function simpanPesananTransaksi(client, validated) {
  const {
    nama_pelanggan: namaPelanggan,
    email,
    nomor_telepon: nomorTelepon,
    metode_pembayaran: metodePembayaran,
    keranjang,
  } = validated;

  // Ambil harga dan nama produk dari database (harga tidak dipercaya dari frontend).
  const idMenuList = [...keranjang.keys()];

  const hasilProduk = await client.query(
    `
    SELECT id, name, price, is_available
    FROM public.products
    WHERE id = ANY($1::bigint[])
    FOR SHARE
    `,
    [idMenuList]
  );

  if (hasilProduk.rows.length !== idMenuList.length) {
    throw new Error('Ada produk yang tidak ditemukan.');
  }

  if (hasilProduk.rows.some((produk) => !produk.is_available)) {
    throw new Error('Ada menu yang tidak tersedia.');
  }

  // Simpan pesanan utama di public.pesanan
  const hasilPesanan = await client.query(
    `
    INSERT INTO public.pesanan (
      nama_pelanggan,
      email,
      nomor_telepon,
      tanggal_pesanan,
      total_harga,
      metode_pembayaran,
      status_pesanan
    )
    VALUES ($1, $2, $3, NOW(), 0, $4, 'lunas')
    RETURNING id_pesanan, tanggal_pesanan
    `,
    [namaPelanggan, email, nomorTelepon, metodePembayaran]
  );

  const pesanan = hasilPesanan.rows[0];

  // Simpan rincian setiap produk di public.detail_pesanan
  for (const produk of hasilProduk.rows) {
    const jumlah = keranjang.get(String(produk.id));

    await client.query(
      `
      INSERT INTO public.detail_pesanan (
        id_pesanan,
        id_menu,
        nama_menu,
        harga,
        jumlah,
        subtotal
      )
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $4::numeric * $5::integer
      )
      `,
      [pesanan.id_pesanan, produk.id, produk.name, produk.price, jumlah]
    );
  }

  // Hitung total berdasarkan detail pesanan
  const hasilTotal = await client.query(
    `
    UPDATE public.pesanan
    SET total_harga = (
      SELECT COALESCE(SUM(subtotal), 0)
      FROM public.detail_pesanan
      WHERE id_pesanan = $1
    )
    WHERE id_pesanan = $1
    RETURNING total_harga, status_pesanan
    `,
    [pesanan.id_pesanan]
  );

  const totalHarga = hasilTotal.rows[0].total_harga;

  // Ambil detail yang sudah disimpan
  const hasilDetail = await client.query(
    `
    SELECT
      id_detail,
      id_menu,
      nama_menu,
      harga,
      jumlah,
      subtotal
    FROM public.detail_pesanan
    WHERE id_pesanan = $1
    ORDER BY id_detail
    `,
    [pesanan.id_pesanan]
  );

  // Sinkronkan ke tabel pelanggan, orders, order_items, dan payments agar data analitik ikut ter-update
  const customerId = await upsertCustomer(client, {
    namaPelanggan,
    email,
    nomorTelepon,
  });

  const orderCode = `DK-${pesanan.id_pesanan}`;
  const hasilOrder = await client.query(
    `
    INSERT INTO public.orders (
      order_code,
      customer_id,
      order_type,
      subtotal,
      discount,
      total,
      status,
      created_at
    )
    VALUES ($1, $2, 'takeaway', $3, 0, $3, 'completed', $4)
    RETURNING id, order_code
    `,
    [orderCode, customerId, totalHarga, pesanan.tanggal_pesanan]
  );

  const order = hasilOrder.rows[0];

  for (const produk of hasilProduk.rows) {
    const jumlah = keranjang.get(String(produk.id));
    await client.query(
      `
      INSERT INTO public.order_items (
        order_id,
        product_id,
        quantity,
        unit_price,
        line_total
      )
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $4::numeric * $3::integer
      )
      `,
      [order.id, produk.id, jumlah, produk.price]
    );
  }

  await client.query(
    `
    INSERT INTO public.payments (
      order_id,
      method,
      amount,
      status,
      paid_at
    )
    VALUES ($1, $2, $3, 'paid', $4)
    `,
    [order.id, metodePembayaran, totalHarga, pesanan.tanggal_pesanan]
  );

  return {
    id_pesanan: pesanan.id_pesanan,
    order_id: order.id,
    order_code: order.order_code,
    customer_id: customerId,
    nama_pelanggan: namaPelanggan,
    email,
    nomor_telepon: nomorTelepon,
    tanggal_pesanan: pesanan.tanggal_pesanan,
    metode_pembayaran: metodePembayaran,
    total_harga: totalHarga,
    status_pesanan: hasilTotal.rows[0].status_pesanan,
    items: hasilDetail.rows,
  };
}

// POST /api/pesanan
router.post('/', async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    // 1. Validasi payload checkout
    const validation = validatePesananPayload(req.body);
    if (validation.error) {
      return res.status(400).json({
        error: validation.error,
      });
    }

    // 2. Hubungkan ke database & mulai transaksi PostgreSQL
    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    const data = await simpanPesananTransaksi(client, validation.data);

    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(201).json({
      message: 'Pesanan berhasil disimpan.',
      data,
    });

  } catch (error) {
    // Batalkan transaksi jika terjadi kegagalan
    if (client && transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback gagal:', rollbackError);
      }
    }

    console.error('Gagal menyimpan pesanan:', error);

    if (error.message === 'Ada produk yang tidak ditemukan.') {
      return res.status(400).json({
        error: error.message,
      });
    }

    if (error.message === 'Ada menu yang tidak tersedia.') {
      return res.status(400).json({
        error: error.message,
      });
    }

    return res.status(500).json({
      error: 'Terjadi kesalahan saat menyimpan pesanan.',
    });

  } finally {
    // Kembalikan koneksi ke pool
    if (client) {
      client.release();
    }
  }
});

router.simpanPesananTransaksi = simpanPesananTransaksi;

module.exports = router;
