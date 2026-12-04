const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const cookieParser = require('cookie-parser');

process.env.AUTH_SOURCE = 'admins';
process.env.JWT_SECRET = 'isolated-magic-link-test-secret-for-unit-tests';
process.env.DB_HOST = 'unused';
process.env.DB_USER = 'unused';
process.env.DB_NAME = 'unused';
process.env.SUPABASE_URL = 'https://project.example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-public-anon-key';
process.env.WEB_ORIGIN = 'http://localhost:5173';
process.env.NODE_ENV = 'test';

let account = {
  id: 17,
  name: 'Cafe Admin',
  email: 'admin@example.test',
  role: 'admin',
  created_at: '2026-01-01T00:00:00.000Z',
};
let authEmail = account.email;
const authRequests = [];
const dbPath = require.resolve('../db');
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    async query(sql, [email]) {
      if (!account || account.email.toLowerCase() !== email) return { rows: [] };
      return { rows: sql.includes('SELECT role') ? [{ role: account.role }] : [account] };
    },
  },
};

const originalFetch = global.fetch;
global.fetch = async (input, options = {}) => {
  const url = new URL(input);
  authRequests.push({ url, options });
  if (url.pathname.endsWith('/otp')) return { ok: true, status: 200 };
  if (options.headers.Authorization === 'Bearer invalid-access-token') {
    return { ok: false, status: 401 };
  }
  return {
    ok: true,
    status: 200,
    json: async () => ({ email: authEmail, email_confirmed_at: '2026-01-01T00:00:00.000Z' }),
  };
};

const authRoutes = require('../routes/auth');
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);
app.use((error, req, res, next) => res.status(500).json({ error: error.message }));
let server;

function postJson(path, body) {
  const address = server.address();
  return new Promise((resolve, reject) => {
    const request = http.request({
      host: '127.0.0.1',
      port: address.port,
      path,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, (response) => {
      let data = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { data += chunk; });
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: JSON.parse(data),
      }));
    });
    request.on('error', reject);
    request.end(JSON.stringify(body));
  });
}

test('magic-link auth sends only for admins and creates a cookie only after verified email', async (t) => {
  server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    global.fetch = originalFetch;
    await new Promise((resolve) => server.close(resolve));
  });

  if (!server.listening) {
    await new Promise((resolve) => server.once('listening', resolve));
  }

  const sent = await postJson('/api/auth/magic-link', { email: ' ADMIN@example.test ' });
  assert.equal(sent.status, 200);
  assert.equal(authRequests[0].url.pathname, '/auth/v1/otp');
  assert.equal(authRequests[0].url.searchParams.get('redirect_to'), 'http://localhost:5173/login.html');
  assert.deepEqual(JSON.parse(authRequests[0].options.body), {
    email: 'admin@example.test',
    create_user: false,
  });

  const verified = await postJson('/api/auth/magic-link/verify', {
    access_token: 'valid-access-token-123456',
  });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.user.role, 'admin');
  assert.match(verified.headers['set-cookie'][0], /HttpOnly/i);

  account = { ...account, role: 'staff' };
  const unauthorized = await postJson('/api/auth/magic-link/verify', {
    access_token: 'valid-access-token-123456',
  });
  assert.equal(unauthorized.status, 403);
  assert.equal(unauthorized.headers['set-cookie'], undefined);

  account = { ...account, role: 'admin' };
  const invalidToken = await postJson('/api/auth/magic-link/verify', {
    access_token: 'invalid-access-token',
  });
  assert.equal(invalidToken.status, 401);
});
