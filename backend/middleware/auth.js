const jwt = require('jsonwebtoken');
const pool = require('../db');
const { jwtSecret } = require('../config');
const { source, accountTable, isAdminRole } = require('../auth-source');

const cookieName = 'cafedoiku_token';

async function authenticate(req, res, next) {
  const token = req.cookies[cookieName];

  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    if (payload.account_source !== source && !(source === 'users' && !payload.account_source)) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const { rows: users } = await pool.query(
      `SELECT id, name, email, role, created_at FROM ${accountTable} WHERE id = $1`,
      [payload.sub],
    );

    if (users.length === 0) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    req.user = users[0];
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    return next(error);
  }
}

function requireAdmin(req, res, next) {
  if (!isAdminRole(req.user.role)) {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  return next();
}

module.exports = { authenticate, cookieName, requireAdmin };
