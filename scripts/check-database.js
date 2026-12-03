// Read-only check. Never prints connection credentials or customer records.
const { Pool } = require('pg');

async function check() {
  const pool = new Pool(require('../backend/config').database);
  try {
    await pool.query('SELECT 1');
    console.log('Koneksi database berhasil.');
    const { rows } = await pool.query(`SELECT table_name, column_name, data_type
      FROM information_schema.columns WHERE table_schema = 'public'
      AND table_name IN ('products', 'categories', 'users', 'master_items', 'menu_categories', 'transactions', 'transaction_details')
      ORDER BY table_name, ordinal_position`);
    console.table(rows);
    const { createProductCatalog } = require('../backend/product-catalog');
    await createProductCatalog(pool).items({ query: {} }, { json(result) {
      console.log(`Katalog products dapat dibaca: ${result.total} produk.`);
    } });
  } finally {
    await pool.end();
  }
}

check().catch((error) => {
  console.error(`Pemeriksaan database gagal (${error.code || 'CONFIG_ERROR'}).`);
  if (error.code === 'SELF_SIGNED_CERT_IN_CHAIN') console.error('Isi DB_SSL_CA_FILE dengan sertifikat CA resmi dari dashboard Supabase.');
  process.exitCode = 1;
});
