const test = require('node:test');
const assert = require('node:assert/strict');
const { simpanPesananTransaksi } = require('../routes/pesanan');
const { listPesanan, deletePesananById } = require('../routes/admin-pesanan');
const { validatePesananPayload } = require('../validation');

function createMockClient({ existingCustomerId = null } = {}) {
  const queries = [];

  const client = {
    queries,
    async query(sql, params) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      queries.push({ sql: normalized, params });

      if (normalized.startsWith('SELECT id, name, price, is_available FROM public.products')) {
        return {
          rows: [{ id: '1', name: 'Kopi Susu', price: '20000.00', is_available: true }],
        };
      }
      if (normalized.startsWith('INSERT INTO public.pesanan')) {
        return {
          rows: [{ id_pesanan: '101', tanggal_pesanan: '2026-12-04T12:00:00.000Z' }],
        };
      }
      if (normalized.startsWith('UPDATE public.pesanan')) {
        return {
          rows: [{ total_harga: '40000.00', status_pesanan: 'lunas' }],
        };
      }
      if (normalized.startsWith('SELECT id_detail, id_menu')) {
        return {
          rows: [{
            id_detail: '1',
            id_menu: '1',
            nama_menu: 'Kopi Susu',
            harga: '20000.00',
            jumlah: 2,
            subtotal: '40000.00',
          }],
        };
      }
      if (normalized.startsWith('SELECT id FROM public.customers')) {
        return { rows: existingCustomerId ? [{ id: existingCustomerId }] : [] };
      }
      if (normalized.startsWith('INSERT INTO public.customers')) {
        return { rows: [{ id: '55' }] };
      }
      if (normalized.startsWith('INSERT INTO public.orders')) {
        return { rows: [{ id: '88', order_code: params[0] }] };
      }
      return { rows: [] };
    },
  };

  return client;
}

test('simpanPesananTransaksi inserts pesanan and updates customers, orders, order_items, and payments', async () => {
  const { data: validated } = validatePesananPayload({
    nama_pelanggan: 'Siti Aminah',
    email: 'siti@example.com',
    nomor_telepon: '081234567890',
    metode_pembayaran: 'qris',
    items: [{ id_menu: 1, jumlah: 2 }],
  });

  const client = createMockClient({ existingCustomerId: null });
  const result = await simpanPesananTransaksi(client, validated);

  assert.equal(result.id_pesanan, '101');
  assert.equal(result.order_id, '88');
  assert.equal(result.order_code, 'DK-101');
  assert.equal(result.customer_id, '55');
  assert.equal(result.total_harga, '40000.00');
  assert.equal(result.metode_pembayaran, 'qris');

  assert.ok(client.queries.some((q) => q.sql.startsWith('INSERT INTO public.pesanan')));
  assert.ok(client.queries.some((q) => q.sql.startsWith('INSERT INTO public.detail_pesanan')));
  assert.ok(client.queries.some((q) => q.sql.startsWith('INSERT INTO public.customers')));
  assert.ok(client.queries.some((q) => q.sql.startsWith('INSERT INTO public.orders')));
  assert.ok(client.queries.some((q) => q.sql.startsWith('INSERT INTO public.order_items')));
  assert.ok(client.queries.some((q) => q.sql.startsWith('INSERT INTO public.payments')));
});

test('simpanPesananTransaksi updates existing customer record when email already exists', async () => {
  const { data: validated } = validatePesananPayload({
    nama_pelanggan: 'Siti Baru',
    email: 'siti@example.com',
    nomor_telepon: '089999888777',
    metode_pembayaran: 'transfer',
    items: [{ id_menu: 1, jumlah: 2 }],
  });

  const client = createMockClient({ existingCustomerId: '12' });
  const result = await simpanPesananTransaksi(client, validated);

  assert.equal(result.customer_id, '12');
  const updateCustomer = client.queries.find((q) => q.sql.startsWith('UPDATE public.customers'));
  assert.ok(updateCustomer);
  assert.deepEqual(updateCustomer.params, ['Siti Baru', '089999888777', '12']);
  assert.equal(client.queries.some((q) => q.sql.startsWith('INSERT INTO public.customers')), false);
});

test('deletePesananById removes synced payments, order_items, orders, detail_pesanan, and pesanan', async () => {
  const executed = [];
  const client = {
    async query(sql, params) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      executed.push({ sql: normalized, params });
      if (normalized.startsWith('SELECT id_pesanan FROM public.pesanan')) {
        return { rows: [{ id_pesanan: '101' }] };
      }
      if (normalized.startsWith('SELECT id FROM public.orders')) {
        return { rows: [{ id: '88' }] };
      }
      return { rows: [] };
    },
  };

  const deleted = await deletePesananById(client, '101');
  assert.equal(deleted, true);

  assert.ok(executed.some((q) => q.sql.startsWith('DELETE FROM public.payments WHERE order_id = $1') && q.params[0] === '88'));
  assert.ok(executed.some((q) => q.sql.startsWith('DELETE FROM public.order_items WHERE order_id = $1') && q.params[0] === '88'));
  assert.ok(executed.some((q) => q.sql.startsWith('DELETE FROM public.orders WHERE id = $1') && q.params[0] === '88'));
  assert.ok(executed.some((q) => q.sql.startsWith('DELETE FROM public.detail_pesanan WHERE id_pesanan = $1') && q.params[0] === '101'));
  assert.ok(executed.some((q) => q.sql.startsWith('DELETE FROM public.pesanan WHERE id_pesanan = $1') && q.params[0] === '101'));
});

test('deletePesananById returns false when pesanan does not exist', async () => {
  const client = {
    async query() {
      return { rows: [] };
    },
  };

  const deleted = await deletePesananById(client, '9999');
  assert.equal(deleted, false);
});

test('listPesanan returns ordered transactions with items', async () => {
  const sample = [{ id_pesanan: '101', nama_pelanggan: 'Siti', items: [] }];
  const client = {
    async query(sql) {
      assert.match(sql, /FROM public\.pesanan p/);
      assert.match(sql, /ORDER BY p\.tanggal_pesanan DESC, p\.id_pesanan DESC/);
      return { rows: sample };
    },
  };

  const rows = await listPesanan(client);
  assert.deepEqual(rows, sample);
});
