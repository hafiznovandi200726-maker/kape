const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { jwtSecret, nodeEnv } = require('../config');
const { authenticate, cookieName } = require('../middleware/auth');
const { isValidLogin, isValidRegistration } = require('../validation');
const { source, accountTable, isAdminRole } = require('../auth-source');

const router = express.Router();
const cookieOptions = {
  httpOnly: true,
  secure: nodeEnv === 'production',
  sameSite: 'strict',
  maxAge: 8 * 60 * 60 * 1000,
  path: '/',
};

function issueToken(userId) {
  return jwt.sign({ account_source: source }, jwtSecret, { subject: String(userId), expiresIn: '8h' });
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
    can_access_admin: isAdminRole(user.role),
    management_schema: source === 'users' ? 'legacy' : 'supabase',
  };
}

router.post('/register', async (req, res, next) => {
  if (source === 'admins') {
    return res.status(403).json({ error: 'Akun admin dibuat oleh pengelola, bukan melalui pendaftaran publik.' });
  }
  const { name, email, password } = req.body || {};

  if (!isValidRegistration({ name, email, password })) {
    return res.status(400).json({
      error: 'Name, valid email, and password (8-72 characters) are required.',
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows: insertedUsers } = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      [name.trim(), email.trim().toLowerCase(), passwordHash, 'user'],
    );
    const { rows: users } = await pool.query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [insertedUsers[0].id],
    );

    res.cookie(cookieName, issueToken(insertedUsers[0].id), cookieOptions);
    return res.status(201).json({ user: publicUser(users[0]) });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  const { email, password } = req.body || {};

  if (!isValidLogin({ email, password })) {
    return res.status(400).json({ error: 'Valid email and password are required.' });
  }

  try {
    const { rows: users } = await pool.query(
      `SELECT id, name, email, role, password_hash, created_at FROM ${accountTable} WHERE LOWER(BTRIM(email)) = $1`,
      [email.trim().toLowerCase()],
    );
    const user = users[0];
    const passwordMatches = Boolean(user && await bcrypt.compare(password, user.password_hash));

    if (!user || !passwordMatches) {
      if (nodeEnv !== 'production') {
        console.warn('[auth] Login rejected:', { source, accountFound: Boolean(user), passwordMatches });
      }
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    res.cookie(cookieName, issueToken(user.id), cookieOptions);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie(cookieName, {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'strict',
    path: '/',
  });
  return res.json({ message: 'Logged out successfully.' });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

module.exports = router;
