const test = require('node:test');
const assert = require('node:assert/strict');
const { createProductCatalog } = require('../product-catalog');

function response() {
  return { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test('catalog rejects malformed filters before contacting the database', async () => {
  const catalog = createProductCatalog({ query() { assert.fail('Invalid input reached database'); } });
  for (const query of [{ category_id: "1' OR 1=1" }, { search: ['x'] }, { search: '\0' }, { search: 'x'.repeat(101) }]) {
    const res = response();
    await catalog.items({ query }, res);
    assert.equal(res.statusCode, 400);
  }
});

test('catalog binds filters and returns unavailable products for disabled cards', async () => {
  const product = { id: 'product-1', name: 'Strawberry Pancake', price: '30000.00', is_available: false };
  const catalog = createProductCatalog({ async query(sql, values) {
    assert.deepEqual(values, ['category-1', "Chef's pancake"]);
    assert(!sql.includes("Chef's pancake"));
    assert(!sql.includes('is_available = true'));
    assert(!sql.includes('p.*'));
    return { rows: [product] };
  } });
  const res = response();
  await catalog.items({ query: { category_id: 'category-1', search: " Chef's pancake " } }, res);
  assert.deepEqual(res.body, { items: [product], total: 1 });
});

test('database failures propagate instead of returning static menu data', async () => {
  const catalog = createProductCatalog({ async query() { throw new Error('connection failed'); } });
  await assert.rejects(catalog.items({ query: {} }, response()), /connection failed/);
});
