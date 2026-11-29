const bcrypt = require('bcryptjs');
const pool = require('./db');

const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
const userPassword = process.env.DEMO_USER_PASSWORD;

if (!adminPassword || !userPassword) {
  throw new Error('Set DEMO_ADMIN_PASSWORD and DEMO_USER_PASSWORD before running the seed.');
}

if (
  Buffer.byteLength(adminPassword, 'utf8') < 8
  || Buffer.byteLength(userPassword, 'utf8') < 8
  || Buffer.byteLength(adminPassword, 'utf8') > 72
  || Buffer.byteLength(userPassword, 'utf8') > 72
) {
  throw new Error('Demo passwords must be between 8 and 72 characters.');
}

const seedUsers = [
  { name: 'Admin Cafe', email: 'admin@cafedoiku.test', role: 'admin', password: adminPassword },
  { name: 'Admin Presentasi', email: 'admin2@cafedoiku.test', role: 'admin', password: adminPassword },
  ...Array.from({ length: 8 }, (_, index) => ({
    name: `Pengguna Demo ${index + 1}`,
    email: `user${index + 1}@cafedoiku.test`,
    role: 'user',
    password: userPassword,
  })),
];

async function seed() {
  const connection = await pool.connect();

  try {
    await connection.query('BEGIN');

    for (const user of seedUsers) {
      const { rows: existing } = await connection.query('SELECT id FROM users WHERE email = $1', [user.email]);

      if (existing.length > 0) continue;

      const passwordHash = await bcrypt.hash(user.password, 12);
      await connection.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)',
        [user.name, user.email, passwordHash, user.role],
      );
    }

    await connection.query('COMMIT');
    console.log('Seed complete: 2 demo admins and 8 demo users (existing emails were left unchanged).');
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error('Unable to seed demo users:', error);
  process.exitCode = 1;
});
