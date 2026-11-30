const test = require('node:test');
const assert = require('node:assert/strict');
const { parseId, parseItem } = require('../item-validation');
const valid = { name: ' Nasi Goreng ', category_id: 1, price: '20000.00' };

test('item accepts zero and precise NUMERIC boundary and trims names', () => {
  assert.equal(parseItem(valid).name, 'Nasi Goreng');
  assert.equal(parseItem({ ...valid, price: 0 }).price, '0');
  assert.equal(parseItem({ ...valid, price: '9999999999.99' }).price, '9999999999.99');
});
test('item rejects malformed payload, empty names, invalid categories and prices', () => {
  for (const body of [null, [], {}, { ...valid, name: ' ' }, { ...valid, name: 'x'.repeat(101) },
    { ...valid, name: 'bad\0name' }, { ...valid, category_id: -1 }, { ...valid, category_id: true },
    { ...valid, description: 123 }, { ...valid, description: 'x'.repeat(1001) }, { ...valid, is_available: 'false' }]) {
    assert.equal(parseItem(body), null);
  }
  for (const price of [-1, NaN, Infinity, '', ' ', null, true, [], '1e3', '1.001', '10000000000', 'NaN']) {
    assert.equal(parseItem({ ...valid, price }), null, String(price));
  }
});
test('IDs reject coercion, overflow and SQL injection', () => {
  for (const value of ['', '0', '-1', '1.2', '1e2', ' 1', '1 OR 1=1', '2147483648', [], true, null]) {
    assert.equal(parseId(value), null);
  }
  assert.equal(parseId('2147483647'), 2147483647);
});
