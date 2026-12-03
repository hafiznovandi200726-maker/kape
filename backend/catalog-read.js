const pool = require('./db');
const { parseId } = require('./item-validation');

async function listCategories(req, res) {
  const { rows } = await pool.query(
    'SELECT id, name, slug FROM categories ORDER BY name, id'
  );
  return res.json({ categories: rows, total: rows.length });
}

function listItems(availableOnly = false) {
  return async (req, res) => {
    const category = req.query.category_id === undefined ? null : parseId(req.query.category_id);
    const search = req.query.search === undefined ? '' : req.query.search;
    if (
      (req.query.category_id !== undefined && !category) ||
      typeof search !== 'string' ||
      search.length > 100 ||
      search.includes('\0')
    ) {
      return res.status(400).json({ error: 'Filter kategori atau pencarian tidak valid.' });
    }

    const { rows } = await pool.query(
      `SELECT p.id,
              p.category_id,
              p.name,
              p.description,
              p.price,
              p.image_url,
              p.is_featured,
              p.is_available,
              p.created_at,
              c.name AS category_name,
              c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ($1::integer IS NULL OR p.category_id = $1)
         AND strpos(lower(p.name), lower($2)) > 0
         AND ($3::boolean = false OR p.is_available = true)
       ORDER BY p.id DESC`,
      [category, search.trim(), availableOnly]
    );

    return res.json({ items: rows, total: rows.length });
  };
}

module.exports = { listCategories, listItems };