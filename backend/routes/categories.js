const express = require('express');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id >= 1 ? id : null;
}

function parseName(body) {
  const name = body && typeof body.name === 'string' ? body.name.trim() : '';
  return name.length >= 1 && name.length <= 50 ? name : null;
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.name, c.created_at, COUNT(t.id)::int AS transaction_count
       FROM categories AS c
       LEFT JOIN transactions AS t ON t.category_id = c.id
       GROUP BY c.id, c.name, c.created_at
       ORDER BY c.name`,
    );
    return res.json({ categories: rows, total: rows.length });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  const name = parseName(req.body);

  if (!name) {
    return res.status(400).json({ error: 'Category name is required (1-50 characters).' });
  }

  try {
    const { rows } = await pool.query(
      'INSERT INTO categories (name) VALUES ($1) RETURNING id, name, created_at',
      [name],
    );
    return res.status(201).json({ category: rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Category name already exists.' });
    }
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  const categoryId = parseId(req.params.id);
  const name = parseName(req.body);

  if (!categoryId || !name) {
    return res.status(400).json({ error: 'A valid category id and name (1-50 characters) are required.' });
  }

  try {
    const { rows } = await pool.query(
      'UPDATE categories SET name = $1 WHERE id = $2 RETURNING id, name, created_at',
      [name, categoryId],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    return res.json({ category: rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Category name already exists.' });
    }
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  const categoryId = parseId(req.params.id);

  if (!categoryId) {
    return res.status(400).json({ error: 'A valid category id is required.' });
  }

  try {
    const result = await pool.query('DELETE FROM categories WHERE id = $1', [categoryId]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    return res.json({ message: 'Category deleted.' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({ error: 'Category is still used by transactions and cannot be deleted.' });
    }
    return next(error);
  }
});

module.exports = router;