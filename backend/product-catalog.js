// Only public menu fields are exposed; database credentials stay on the server.
function createProductCatalog(pool) {
  return {
    async categories(req, res) {
      const { rows } = await pool.query('SELECT id, name, slug FROM public.categories ORDER BY name, id');
      res.json({ categories: rows, total: rows.length });
    },
    async items(req, res) {
      const category = req.query.category_id;
      const search = req.query.search ?? '';
      if ((category !== undefined && (typeof category !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(category)))
        || typeof search !== 'string' || search.length > 100 || search.includes('\0')) {
        return res.status(400).json({ error: 'Filter kategori atau pencarian tidak valid.' });
      }
      const { rows } = await pool.query(`SELECT p.id, p.category_id, p.name, p.description,
        p.price, p.image_url, p.is_featured, p.is_available, c.name AS category_name, c.slug AS category_slug,
        ROUND(AVG(r.rating), 2) AS average_rating,
        COUNT(r.id)::integer AS review_count
        FROM public.products p
        JOIN public.categories c ON c.id = p.category_id
        LEFT JOIN public.reviews r ON r.product_id = p.id AND r.is_published = TRUE
        WHERE ($1::text IS NULL OR p.category_id::text = $1)
          AND strpos(lower(p.name), lower($2)) > 0
        GROUP BY p.id, c.id
        ORDER BY c.slug, p.name, p.id`, [category ?? null, search.trim()]);
      res.json({ items: rows, total: rows.length });
    },
  };
}

module.exports = { createProductCatalog };
