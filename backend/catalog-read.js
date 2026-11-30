const pool = require('./db');
const { parseId } = require('./item-validation');

async function listCategories(req, res) {
  const { rows } = await pool.query('SELECT id, name FROM menu_categories ORDER BY name, id');
  return res.json({ categories: rows, total: rows.length });
}

function listItems(availableOnly = false) {
  return async (req, res) => {
    const category = req.query.category_id === undefined ? null : parseId(req.query.category_id);
    const search = req.query.search === undefined ? '' : req.query.search;
    if ((req.query.category_id !== undefined && !category) || typeof search !== 'string'
      || search.length > 100 || search.includes('\0')) {
      return res.status(400).json({ error: 'Filter kategori atau pencarian tidak valid.' });
    }
    const { rows } = await pool.query(`SELECT m.*, c.name AS category_name
      FROM master_items m JOIN menu_categories c ON c.id=m.category_id
      WHERE ($1::integer IS NULL OR m.category_id=$1)
        AND strpos(lower(m.name), lower($2)) > 0
        AND ($3::boolean = false OR m.is_available = true)
      ORDER BY m.id DESC`, [category, search.trim(), availableOnly]);
    return res.json({ items: rows, total: rows.length });
  };
}

module.exports = { listCategories, listItems };
