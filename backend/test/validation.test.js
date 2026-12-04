const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidEmail,
  isValidLogin,
  isValidPhone,
  isValidRegistration,
  validatePesananPayload,
} = require('../validation');

test('email-only sign-in requires a valid email address', () => {
  assert.equal(isValidEmail('admin@example.test'), true);
  assert.equal(isValidEmail(' admin@example.test '), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidEmail('a'.repeat(250) + '@example.test'), false);
});

test('registration requires a valid name, email, and bcrypt-compatible password', () => {
  assert.equal(isValidRegistration({
    name: 'Cafe User',
    email: 'user@example.test',
    password: 'password123',
  }), true);
  assert.equal(isValidRegistration({ name: 'A', email: 'bad-email', password: 'short' }), false);
  assert.equal(isValidRegistration({ name: 'Cafe User', email: 'user@example.test', password: 'é'.repeat(37) }), false);
});

test('login validates email and rejects passwords exceeding bcrypt byte limit', () => {
  assert.equal(isValidLogin({ email: 'user@example.test', password: 'password123' }), true);
  assert.equal(isValidLogin({ email: 'bad-email', password: 'password123' }), false);
  assert.equal(isValidLogin({ email: 'user@example.test', password: 'é'.repeat(37) }), false);
});

test('phone validation accepts standard numbers and rejects short or invalid strings', () => {
  assert.equal(isValidPhone('081234567890'), true);
  assert.equal(isValidPhone('+62 812-3456-7890'), true);
  assert.equal(isValidPhone('12345'), false);
  assert.equal(isValidPhone('abc-defg-hijk'), false);
});

test('checkout payload requires name, email, phone, and cash/transfer/qris payment method', () => {
  const valid = validatePesananPayload({
    nama_pelanggan: ' Budi Santoso ',
    email: ' Budi@Example.com ',
    nomor_telepon: '081234567890',
    metode_pembayaran: 'QRIS',
    items: [{ id_menu: 1, jumlah: 2 }],
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.data.nama_pelanggan, 'Budi Santoso');
  assert.equal(valid.data.email, 'budi@example.com');
  assert.equal(valid.data.nomor_telepon, '081234567890');
  assert.equal(valid.data.metode_pembayaran, 'qris');

  for (const method of ['cash', 'transfer', 'qris']) {
    const res = validatePesananPayload({
      nama_pelanggan: 'Budi',
      email: 'budi@example.com',
      nomor_telepon: '081234567890',
      metode_pembayaran: method,
      items: [{ id_menu: 1, jumlah: 1 }],
    });
    assert.equal(res.error, undefined);
  }

  assert.equal(validatePesananPayload({
    nama_pelanggan: 'Budi',
    email: 'bad-email',
    nomor_telepon: '081234567890',
    metode_pembayaran: 'cash',
    items: [{ id_menu: 1, jumlah: 1 }],
  }).error, 'Email pelanggan tidak valid.');

  assert.equal(validatePesananPayload({
    nama_pelanggan: 'Budi',
    email: 'budi@example.com',
    nomor_telepon: '123',
    metode_pembayaran: 'cash',
    items: [{ id_menu: 1, jumlah: 1 }],
  }).error, 'Nomor telepon tidak valid.');

  assert.equal(validatePesananPayload({
    nama_pelanggan: 'Budi',
    email: 'budi@example.com',
    nomor_telepon: '081234567890',
    metode_pembayaran: 'debit',
    items: [{ id_menu: 1, jumlah: 1 }],
  }).error, 'Metode pembayaran harus cash, transfer, atau qris.');
});
