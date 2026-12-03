const express = require('express');
const { rateLimit } = require('express-rate-limit');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { readAnalytics } = require('../analytics');

const router = express.Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(authenticate, requireAdmin);
router.use(rateLimit({ windowMs: 60000, limit: 30, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan analisis. Coba lagi sebentar.' } }));
router.get('/', async (req, res) => {
  try {
    res.json(await readAnalytics(pool));
  } catch (error) {
    console.error('Analytics query failed:', error.code || error.name);
    res.status(503).json({ error: 'Analisis belum dapat diperbarui. Silakan coba lagi.' });
  }
});
module.exports = router;
