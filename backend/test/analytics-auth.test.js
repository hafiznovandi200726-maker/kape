const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.AUTH_SOURCE = 'admins';
process.env.JWT_SECRET = 'isolated-analytics-test-secret-not-for-production';
process.env.DB_HOST = 'unused';
process.env.DB_USER = 'unused';
process.env.DB_NAME = 'unused';
const dbPath = require.resolve('../db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {
  query: async (sql, [id]) => ({ rows: id === 'missing' ? [] : [{ id, role: id }] }),
} };
const { authenticate, requireAdmin, cookieName } = require('../middleware/auth');
const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });

test('anonymous, expired and wrong-source sessions cannot access analytics', async () => {
  const tokens = [undefined, 'invalid',
    jwt.sign({ account_source: 'admins' }, process.env.JWT_SECRET, { subject: 'owner', expiresIn: -1 }),
    jwt.sign({ account_source: 'users' }, process.env.JWT_SECRET, { subject: 'owner' }),
    jwt.sign({ account_source: 'admins' }, process.env.JWT_SECRET, { subject: 'missing' }),
  ];
  for (const token of tokens) {
    const res = response();
    await authenticate({ cookies: { [cookieName]: token } }, res, () => assert.fail('Unauthorized session passed'));
    assert.equal(res.code, 401);
  }
});

test('only current admin/owner roles pass the authorization gate', async () => {
  for (const role of ['owner', 'admin', 'user', 'staff']) {
    const token = jwt.sign({ account_source: 'admins' }, process.env.JWT_SECRET, { subject: role });
    const req = { cookies: { [cookieName]: token } };
    const res = response();
    let authenticated = false;
    await authenticate(req, res, () => { authenticated = true; });
    assert(authenticated);
    let authorized = false;
    requireAdmin(req, res, () => { authorized = true; });
    assert.equal(authorized, ['owner', 'admin'].includes(role));
    if (!authorized) assert.equal(res.code, 403);
  }
});
