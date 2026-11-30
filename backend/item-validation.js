function parseId(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  if (!/^[1-9]\d*$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isInteger(id) && id <= 2147483647 ? id : null;
}

function parseItem(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const categoryId = parseId(body.category_id);
  const price = typeof body.price === 'string' || typeof body.price === 'number' ? String(body.price) : '';
  const description = body.description === undefined ? '' : body.description;
  const available = body.is_available === undefined ? true : body.is_available;
  // NUMERIC(12,2): maksimal 10 digit bilangan bulat, dua digit pecahan.
  if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name)
    || !categoryId || !/^\d{1,10}(\.\d{1,2})?$/.test(price)
    || typeof description !== 'string' || description.length > 1000 || description.includes('\0')
    || typeof available !== 'boolean') return null;
  return { name, category_id: categoryId, price, description: description.trim(), is_available: available };
}

module.exports = { parseId, parseItem };
