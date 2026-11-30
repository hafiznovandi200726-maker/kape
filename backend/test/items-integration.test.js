const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

// Opt-in: hanya cluster sementara khusus tes, tidak memakai konfigurasi .env proyek.
test('CRUD Master: PostgreSQL, HTTP, authorization, analytics and regression', {
  skip: process.env.CRUD_INTEGRATION !== '1', timeout: 60000,
}, async (t) => {
  const { Client } = require('pg');
  const bcrypt = require('bcryptjs');
  const db = new Client({ host: '127.0.0.1', port: 55439, user: 'crud_test', database: 'postgres', password: '' });
  await db.connect();
  let server;
  const root = path.resolve(__dirname, '../..');
  const sql = (name) => fs.readFileSync(path.join(root, 'database', name), 'utf8');
  try {
    // Refuse any database that is not explicitly initialized as our isolated fixture.
    const marker = await db.query("SELECT current_user AS name, current_setting('data_directory') AS directory");
    assert.equal(marker.rows[0].name, 'crud_test');
    assert.match(marker.rows[0].directory.replaceAll('\\', '/'), /\/\.tmp-crud\/pgdata$/);
    await db.query(sql('schema.sql'));
    await db.query(sql('migration_master_items.sql'));
    await db.query(sql('seed_master_items.sql'));
    await t.test('migration/seed repeat without duplicates; 10 items across 3 categories', async () => {
      const before = await db.query('SELECT count(*)::int AS n, count(DISTINCT category_id)::int AS c FROM master_items');
      await db.query(sql('migration_master_items.sql'));
      await db.query(sql('seed_master_items.sql'));
      const after = await db.query('SELECT count(*)::int AS n, count(DISTINCT category_id)::int AS c FROM master_items');
      assert.deepEqual(after.rows, before.rows);
      assert.ok(after.rows[0].n >= 10 && after.rows[0].c >= 3);
    });
    const password = 'Isolated-test-password';
    const hash = await bcrypt.hash(password, 4);
    for (const role of ['admin', 'user']) {
      await db.query(`INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4)
        ON CONFLICT(email) DO NOTHING`, [role, `${role}@isolated.test`, hash, role]);
    }
    server = spawn(process.execPath, ['backend/server.js'], { cwd: root, stdio: 'ignore', env: {
      ...process.env, DB_HOST: '127.0.0.1', DB_PORT: '55439', DB_USER: 'crud_test', DB_NAME: 'postgres',
      DB_PASSWORD: '', JWT_SECRET: 'isolated-integration-test-secret-32-characters', PORT: '55440',
    } });
    const api = async (url, method = 'GET', body, cookie = '') => {
      const response = await fetch(`http://127.0.0.1:55440/api${url}`, {
        method, headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
    };
    for (let i = 0; i < 50; i++) {
      try { if ((await api('/health')).status === 200) break; } catch {}
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const login = async (role) => {
      const result = await api('/auth/login', 'POST', { email: `${role}@isolated.test`, password });
      assert.equal(result.status, 200);
      return result.cookie;
    };
    const admin = await login('admin');
    const user = await login('user');
    await t.test('401 anonymous and 403 non-admin on all item operations', async () => {
      for (const [url, method] of [['/admin/items', 'GET'], ['/admin/items/1','GET'], ['/admin/items','POST'],
        ['/admin/items/1','PUT'], ['/admin/items/1','DELETE'], ['/admin/items/categories','GET']]) {
        assert.equal((await api(url, method, method === 'POST' || method === 'PUT' ? {} : undefined)).status, 401);
        assert.equal((await api(url, method, method === 'POST' || method === 'PUT' ? {} : undefined, user)).status, 403);
      }
    });
    const categories = (await api('/admin/items/categories', 'GET', undefined, admin)).body.categories;
    const categoryId = categories[0].id;
    const valid = { name: 'Menu Uji CRUD', category_id: categoryId, price: '12345.67', description: 'uji', is_available: true };
    await t.test('public catalog shares admin categories and reflects updates, excludes unavailable menus', async () => {
      const publicCategories = await api('/catalog/categories');
      assert.equal(publicCategories.status, 200);
      assert.deepEqual(publicCategories.body.categories, categories);
      const created = await api('/admin/items', 'POST', { ...valid, name: 'Catalog integration fixture' }, admin);
      assert.equal(created.status, 201);
      const id = created.body.item.id;
      try {
        const visible = await api(`/catalog/items?category_id=${categoryId}&search=Catalog%20integration`);
        assert.equal(visible.status, 200);
        assert.equal(visible.body.items[0].id, id);
        await api(`/admin/items/${id}`, 'PUT', { ...valid, name: 'Catalog integration fixture', price: '19000', is_available: false }, admin);
        assert.equal((await api('/catalog/items?search=Catalog%20integration')).body.items.length, 0);
        assert.equal((await api(`/admin/items/${id}`, 'GET', undefined, admin)).body.item.price, '19000.00');
        assert.equal((await api('/catalog/items?category_id=bad')).status, 400);
        assert.equal((await fetch('http://127.0.0.1:55440/api/catalog/items', { method: 'POST' })).status, 404);
      } finally { await api(`/admin/items/${id}`, 'DELETE', undefined, admin); }
    });
    let item;
    await t.test('POST and PUT persist exact prices; GET detail/list/filter/search combinations', async () => {
      const added = await api('/admin/items', 'POST', valid, admin);
      assert.equal(added.status, 201);
      item = added.body.item;
      assert.equal((await db.query('SELECT price FROM master_items WHERE id=$1', [item.id])).rows[0].price, '12345.67');
      assert.equal((await api(`/admin/items/${item.id}`, 'GET', undefined, admin)).body.item.name, valid.name);
      const all = await api('/admin/items', 'GET', undefined, admin);
      assert.ok(all.body.items.length >= 11);
      const filtered = await api(`/admin/items?category_id=${categoryId}`, 'GET', undefined, admin);
      assert.ok(filtered.body.items.every((row) => row.category_id === categoryId));
      assert.equal((await api('/admin/items?search=Menu%20Uji%20CRUD', 'GET', undefined, admin)).body.items.length, 1);
      assert.equal((await api(`/admin/items?category_id=${categoryId}&search=menu%20uji`, 'GET', undefined, admin)).body.items.length, 1);
      assert.equal((await api('/admin/items?search=%27%20OR%201%3D1--', 'GET', undefined, admin)).body.items.length, 0);
      assert.equal((await api(`/admin/items/${item.id}`, 'PUT', { ...valid, price: '0', name: 'Menu Diubah' }, admin)).status, 200);
      assert.equal((await db.query('SELECT name, price FROM master_items WHERE id=$1', [item.id])).rows[0].price, '0.00');
    });
    await t.test('400 validation and missing category; 404 missing item', async () => {
      for (const body of [{}, { ...valid, name: ' ' }, { ...valid, price: -1 }, { ...valid, category_id: 2147483647 }]) {
        assert.equal((await api('/admin/items', 'POST', body, admin)).status, 400);
        assert.equal((await api(`/admin/items/${item.id}`, 'PUT', body, admin)).status, 400);
      }
      for (const method of ['GET', 'PUT', 'DELETE']) {
        assert.equal((await api('/admin/items/2147483647', method, method === 'PUT' ? valid : undefined, admin)).status, 404);
        assert.equal((await api('/admin/items/invalid', method, method === 'PUT' ? valid : undefined, admin)).status, 400);
      }
      assert.equal((await api('/admin/items?category_id=invalid', 'GET', undefined, admin)).status, 400);
    });
    await t.test('DELETE unused item removes DB row', async () => {
      assert.equal((await api(`/admin/items/${item.id}`, 'DELETE', undefined, admin)).status, 200);
      assert.equal((await db.query('SELECT id FROM master_items WHERE id=$1', [item.id])).rowCount, 0);
    });
    const usedItem = (await db.query('SELECT * FROM master_items ORDER BY id LIMIT 1')).rows[0];
    const customer = (await db.query("INSERT INTO customers(name,email) VALUES('Integration fixture','fixture@isolated.test') ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name RETURNING id")).rows[0];
    const transaction = (await db.query("INSERT INTO transactions(customer_id,total_amount,status) VALUES($1,$2,'completed') RETURNING id", [customer.id, Number(usedItem.price) * 3])).rows[0];
    await db.query('INSERT INTO transaction_details(transaction_id,item_id,quantity,unit_price) VALUES($1,$2,3,$3)', [transaction.id, usedItem.id, usedItem.price]);
    await t.test('409 on used item; direct SQL FK rejects deletion and preserves history', async () => {
      assert.equal((await api(`/admin/items/${usedItem.id}`, 'DELETE', undefined, admin)).status, 409);
      await assert.rejects(db.query('DELETE FROM master_items WHERE id=$1', [usedItem.id]),
        (error) => ['23503', '23001'].includes(error.code));
      assert.equal((await db.query('SELECT * FROM transaction_details WHERE transaction_id=$1', [transaction.id])).rowCount, 1);
    });
    await t.test('NUMERIC, FK and CHECK database constraints reject bypassing API validation', async () => {
      await assert.rejects(db.query('INSERT INTO master_items(category_id,name,price) VALUES($1,$2,-1)', [categoryId, 'negative']), { code: '23514' });
      await assert.rejects(db.query("INSERT INTO master_items(category_id,name,price) VALUES($1,' ',1)", [categoryId]), { code: '23514' });
      await assert.rejects(db.query("INSERT INTO master_items(category_id,name,price) VALUES(2147483647,'bad FK',1)"), { code: '23503' });
      const type = await db.query("SELECT data_type,numeric_precision,numeric_scale FROM information_schema.columns WHERE table_name='master_items' AND column_name='price'");
      assert.deepEqual(type.rows[0], { data_type: 'numeric', numeric_precision: 12, numeric_scale: 2 });
    });
    await t.test('Q-E sums quantities and Q-I excludes every ordered item', async () => {
      const queries = await db.query(sql('analytics_master_items.sql'));
      assert.ok(Number(queries[0].rows.find((row) => row.category_id === usedItem.category_id).total_items_sold) >= 3);
      assert.ok(queries[1].rows.length > 0);
      assert.ok(queries[1].rows.every((row) => row.item_id !== usedItem.id));
    });
    await t.test('existing auth, admin users and order categories remain accessible', async () => {
      for (const url of ['/health', '/auth/me', '/admin/users', '/admin/categories']) {
        assert.equal((await api(url, 'GET', undefined, admin)).status, 200);
      }
      assert.equal((await db.query("SELECT count(*)::int AS n FROM categories WHERE name IN ('Dine In','Take Away','Delivery')")).rows[0].n, 3);
    });
  } finally {
    if (server) {
      const closed = new Promise((resolve) => server.once('exit', resolve));
      server.kill();
      await closed;
    }
    await db.end();
  }
});
