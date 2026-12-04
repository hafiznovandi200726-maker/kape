const test = require('node:test');
const assert = require('node:assert/strict');
const { createSupabaseAuth } = require('../supabase-auth');

test('magic links use the configured redirect and do not create accounts', async () => {
  let request;
  const auth = createSupabaseAuth({
    url: 'https://project.example.supabase.co/',
    anonKey: 'public-anon-key',
    fetchImpl: async (url, options) => {
      request = { url: String(url), options };
      return { ok: true, status: 200 };
    },
  });

  await auth.sendMagicLink('admin@example.test', 'http://localhost:5173/login.html');

  const requestUrl = new URL(request.url);
  assert.equal(requestUrl.pathname, '/auth/v1/otp');
  assert.equal(requestUrl.searchParams.get('redirect_to'), 'http://localhost:5173/login.html');
  assert.deepEqual(JSON.parse(request.options.body), { email: 'admin@example.test', create_user: false });
  assert.equal(request.options.headers.apikey, 'public-anon-key');
});

test('magic-link verification asks Supabase Auth to validate the access token', async () => {
  let request;
  const auth = createSupabaseAuth({
    url: 'https://project.example.supabase.co',
    anonKey: 'public-anon-key',
    fetchImpl: async (url, options) => {
      request = { url: String(url), options };
      return { ok: true, status: 200, json: async () => ({ id: 'auth-user', email: 'admin@example.test' }) };
    },
  });

  const user = await auth.getUser('temporary-access-token');

  assert.equal(request.url, 'https://project.example.supabase.co/auth/v1/user');
  assert.equal(request.options.headers.Authorization, 'Bearer temporary-access-token');
  assert.equal(user.email, 'admin@example.test');
});

test('invalid magic-link tokens are rejected and provider errors are surfaced', async () => {
  const unauthorized = createSupabaseAuth({
    url: 'https://project.example.supabase.co',
    anonKey: 'public-anon-key',
    fetchImpl: async () => ({ ok: false, status: 401 }),
  });
  assert.equal(await unauthorized.getUser('invalid-token'), null);

  const unavailable = createSupabaseAuth({
    url: 'https://project.example.supabase.co',
    anonKey: 'public-anon-key',
    fetchImpl: async () => ({ ok: false, status: 503 }),
  });
  await assert.rejects(unavailable.getUser('temporary-access-token'), /could not verify/);
});
