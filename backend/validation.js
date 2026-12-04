const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+\d\s()-]{8,30}$/;
const ALLOWED_PAYMENT_METHODS = new Set(['cash', 'transfer', 'qris']);

function isValidEmail(email) {
  return typeof email === 'string'
    && email.length <= 254
    && emailPattern.test(email.trim());
}

function isValidPhone(phone) {
  if (typeof phone !== 'string') return false;
  const trimmed = phone.trim();
  if (!phonePattern.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 20;
}

function validatePesananPayload(body) {
  const {
    nama_pelanggan: namaPelanggan,
    email,
    nomor_telepon: nomorTelepon,
    metode_pembayaran: metodePembayaran,
    items,
  } = body || {};

  if (
    typeof namaPelanggan !== 'string' ||
    !namaPelanggan.trim() ||
    namaPelanggan.trim().length > 100
  ) {
    return { error: 'Nama pelanggan wajib diisi.' };
  }

  if (!isValidEmail(email)) {
    return { error: 'Email pelanggan tidak valid.' };
  }

  if (!isValidPhone(nomorTelepon)) {
    return { error: 'Nomor telepon tidak valid.' };
  }

  const normalizedPayment = typeof metodePembayaran === 'string'
    ? metodePembayaran.trim().toLowerCase()
    : '';

  if (!ALLOWED_PAYMENT_METHODS.has(normalizedPayment)) {
    return { error: 'Metode pembayaran harus cash, transfer, atau qris.' };
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return { error: 'Keranjang kosong atau tidak valid.' };
  }

  const keranjang = new Map();

  for (const item of items) {
    const idMenu = String(item?.id_menu ?? '');
    const jumlah = Number(item?.jumlah);

    if (
      !/^\d+$/.test(idMenu) ||
      BigInt(idMenu) <= 0n ||
      !Number.isInteger(jumlah) ||
      jumlah <= 0 ||
      jumlah > 99
    ) {
      return { error: 'ID menu atau jumlah tidak valid.' };
    }

    const jumlahBaru = (keranjang.get(idMenu) || 0) + jumlah;

    if (jumlahBaru > 99) {
      return { error: 'Jumlah setiap menu maksimal 99.' };
    }

    keranjang.set(idMenu, jumlahBaru);
  }

  return {
    data: {
      nama_pelanggan: namaPelanggan.trim(),
      email: email.trim().toLowerCase(),
      nomor_telepon: nomorTelepon.trim(),
      metode_pembayaran: normalizedPayment,
      keranjang,
    },
  };
}

function isValidRegistration({ name, email, password }) {
  return typeof name === 'string'
    && name.trim().length >= 2
    && name.trim().length <= 100
    && isValidEmail(email)
    && typeof password === 'string'
    && Buffer.byteLength(password, 'utf8') >= 8
    && Buffer.byteLength(password, 'utf8') <= 72;
}

function isValidLogin({ email, password }) {
  return isValidEmail(email)
    && typeof password === 'string'
    && password.length > 0
    && Buffer.byteLength(password, 'utf8') <= 72;
}

module.exports = {
  ALLOWED_PAYMENT_METHODS,
  isValidEmail,
  isValidLogin,
  isValidPhone,
  isValidRegistration,
  validatePesananPayload,
};
