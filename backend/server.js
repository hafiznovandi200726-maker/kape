const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const path = require('node:path');
const pool = require('./db');
const { port, webOrigin } = require('./config');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const categoryRoutes = require('./routes/categories');
const itemRoutes = require('./routes/items');
const catalogRoutes = require('./routes/catalog');
const transactionRoutes = require('./routes/transactions');
const pesananRoutes = require('./routes/pesanan');
const adminPesananRoutes = require('./routes/admin-pesanan');
const reviewRoutes = require('./routes/reviews');
const app = express();

app.use(helmet());
app.use(cors({ origin: webOrigin, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

app.use(express.static(path.resolve(__dirname, '../dist')));

// Halaman utama API
app.get('/', (req, res) => {
  res.json({
    message: 'Selamat datang di Cafe DoiKu API!',
    status: 'Backend berjalan dengan baik',
    database: 'PostgreSQL terhubung'
  });
});

app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    return next(error);
  }
});
app.use('/api/catalog', catalogRoutes);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/admin/analytics', require('./routes/analytics'));
app.use('/api/admin/items', itemRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/categories', categoryRoutes);
app.use('/api/admin/transactions', transactionRoutes);
app.use('/api/admin/pesanan', adminPesananRoutes);
app.use('/api/pesanan', pesananRoutes);
app.use('/api/reviews', reviewRoutes);

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  console.error('DETAIL ERROR:', error);

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON body.'
    });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Request body is too large.'
    });
  }

  return res.status(error.status || 500).json({
    error: 'Internal server error.',
    details: error.message,
    code: error.code
  });
});


async function start() {
  await pool.query('SELECT 1');
  app.listen(port, () => {
    console.log(`Cafe DoiKu API listening on http://localhost:${port}`);
  });
}

// Vercel imports the Express app as a serverless function; local deployments
// still start the HTTP listener and check the database before accepting traffic.
if (require.main === module) {
  start().catch((error) => {
    console.error('Unable to start API:', error);
    process.exitCode = 1;
  });
}

module.exports = app;

