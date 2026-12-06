const express = require('express');
const pool = require('../db');
const { validateReviewPayload } = require('../validation');

const router = express.Router();

async function resolveReviewCustomer(client, { namaPelanggan, email }) {
  if (email) {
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
        'UPDATE public.customers SET name = $1 WHERE id = $2',
        [namaPelanggan, customerId]
      );
      return customerId;
    }
    const inserted = await client.query(
      `
      INSERT INTO public.customers (name, email)
      VALUES ($1, $2)
      RETURNING id
      `,
      [namaPelanggan, email]
    );
    return inserted.rows[0].id;
  }

  const existingByName = await client.query(
    `
    SELECT id
    FROM public.customers
    WHERE LOWER(name) = LOWER($1) AND email IS NULL
    ORDER BY id
    LIMIT 1
    `,
    [namaPelanggan]
  );

  if (existingByName.rows.length > 0) {
    return existingByName.rows[0].id;
  }

  const inserted = await client.query(
    `
    INSERT INTO public.customers (name)
    VALUES ($1)
    RETURNING id
    `,
    [namaPelanggan]
  );
  return inserted.rows[0].id;
}

async function listProductReviews(client, productId) {
  const { rows } = await client.query(
    `
    SELECT
      r.id,
      r.product_id,
      r.rating,
      r.comment,
      r.created_at,
      c.name AS customer_name
    FROM public.reviews r
    JOIN public.customers c ON c.id = r.customer_id
    WHERE r.product_id = $1 AND r.is_published = TRUE
    ORDER BY r.created_at DESC, r.id DESC
    `,
    [productId]
  );
  return rows;
}

async function saveProductReview(client, validated) {
  const {
    product_id: productId,
    nama_pelanggan: namaPelanggan,
    email,
    rating,
    comment,
  } = validated;

  const productRes = await client.query(
    'SELECT id, name FROM public.products WHERE id = $1',
    [productId]
  );
  if (productRes.rows.length === 0) {
    const err = new Error('Menu tidak ditemukan.');
    err.status = 404;
    throw err;
  }

  const customerId = await resolveReviewCustomer(client, { namaPelanggan, email });

  const inserted = await client.query(
    `
    INSERT INTO public.reviews (customer_id, product_id, rating, comment, is_published)
    VALUES ($1, $2, $3, $4, TRUE)
    RETURNING id, customer_id, product_id, rating, comment, is_published, created_at
    `,
    [customerId, productId, rating, comment]
  );

  return {
    ...inserted.rows[0],
    customer_name: namaPelanggan,
    product_name: productRes.rows[0].name,
  };
}

// GET /api/reviews?product_id=...
router.get('/', async (req, res, next) => {
  const productId = String(req.query.product_id ?? '');
  if (!/^\d+$/.test(productId) || BigInt(productId) <= 0n) {
    return res.status(400).json({ error: 'ID menu tidak valid.' });
  }

  try {
    const reviews = await listProductReviews(pool, productId);
    return res.json({ reviews, total: reviews.length });
  } catch (error) {
    return next(error);
  }
});

// POST /api/reviews
router.post('/', async (req, res, next) => {
  const validation = validateReviewPayload(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    const review = await saveProductReview(client, validation.data);

    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(201).json({
      message: 'Rating dan ulasan berhasil disimpan.',
      data: review,
    });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query('ROLLBACK').catch(() => {});
    }
    if (error.status === 404) {
      return res.status(404).json({ error: error.message });
    }
    return next(error);
  } finally {
    if (client) {
      client.release();
    }
  }
});

router.listProductReviews = listProductReviews;
router.saveProductReview = saveProductReview;

module.exports = router;

