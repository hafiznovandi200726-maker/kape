
const express = require('express');
const pool = require('../db');

const router = express.Router();

// POST /api/pesanan
router.post('/', async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    // 1. Hubungkan ke database
    client = await pool.connect();

    const {
      nama_pelanggan,
      metode_pembayaran,
      items,
    } = req.body;

    // 2. Validasi nama pelanggan
    if (
      typeof nama_pelanggan !== 'string' ||
      !nama_pelanggan.trim() ||
      nama_pelanggan.trim().length > 100
    ) {
      return res.status(400).json({
        error: 'Nama pelanggan wajib diisi.',
      });
    }

    // 3. Validasi metode pembayaran
    if (
      typeof metode_pembayaran !== 'string' ||
      !metode_pembayaran.trim() ||
      metode_pembayaran.trim().length > 50
    ) {
      return res.status(400).json({
        error: 'Metode pembayaran tidak valid.',
      });
    }

    // 4. Validasi keranjang
    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      return res.status(400).json({
        error: 'Keranjang kosong atau tidak valid.',
      });
    }

    // 5. Gabungkan produk dengan ID yang sama
    const keranjang = new Map();

    for (const item of items) {
      const idMenu = String(item.id_menu ?? '');
      const jumlah = Number(item.jumlah);

      if (
        !/^\d+$/.test(idMenu) ||
        BigInt(idMenu) <= 0n ||
        !Number.isInteger(jumlah) ||
        jumlah <= 0 ||
        jumlah > 99
      ) {
        return res.status(400).json({
          error: 'ID menu atau jumlah tidak valid.',
        });
      }

      const jumlahBaru =
        (keranjang.get(idMenu) || 0) + jumlah;

      if (jumlahBaru > 99) {
        return res.status(400).json({
          error: 'Jumlah setiap menu maksimal 99.',
        });
      }

      keranjang.set(idMenu, jumlahBaru);
    }

    // 6. Mulai transaksi PostgreSQL
    await client.query('BEGIN');
    transactionStarted = true;

    // 7. Ambil harga dan nama produk dari database
    // Harga tidak dipercaya dari frontend.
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

    // Pastikan semua produk ditemukan
    if (hasilProduk.rows.length !== idMenuList.length) {
      throw new Error('Ada produk yang tidak ditemukan.');
    }

    // Pastikan semua produk tersedia
    const produkTidakTersedia =
      hasilProduk.rows.some(
        (produk) => !produk.is_available
      );

    if (produkTidakTersedia) {
      throw new Error('Ada menu yang tidak tersedia.');
    }

    // 8. Simpan pesanan utama
    const hasilPesanan = await client.query(
      `
      INSERT INTO public.pesanan (
        nama_pelanggan,
        tanggal_pesanan,
        total_harga,
        metode_pembayaran,
        status_pesanan
      )
      VALUES ($1, NOW(), 0, $2, 'lunas')
      RETURNING id_pesanan, tanggal_pesanan
      `,
      [
        nama_pelanggan.trim(),
        metode_pembayaran.trim(),
      ]
    );

    const pesanan = hasilPesanan.rows[0];

    // 9. Simpan rincian setiap produk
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
        [
          pesanan.id_pesanan,
          produk.id,
          produk.name,
          produk.price,
          jumlah,
        ]
      );
    }

    // 10. Hitung total berdasarkan detail pesanan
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

    // 11. Ambil detail yang sudah disimpan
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

    // 12. Simpan seluruh transaksi
    await client.query('COMMIT');
    transactionStarted = false;

    // 13. Kirim hasil ke frontend
    return res.status(201).json({
      message: 'Pesanan berhasil disimpan.',
      data: {
        id_pesanan: pesanan.id_pesanan,
        nama_pelanggan: nama_pelanggan.trim(),
        tanggal_pesanan: pesanan.tanggal_pesanan,
        metode_pembayaran: metode_pembayaran.trim(),
        total_harga: hasilTotal.rows[0].total_harga,
        status_pesanan: hasilTotal.rows[0].status_pesanan,
        items: hasilDetail.rows,
      },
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

module.exports = router;
