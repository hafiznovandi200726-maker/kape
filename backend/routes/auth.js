const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const pool = require('../db');
const { jwtSecret, nodeEnv, webOrigin, supabaseUrl, supabaseAnonKey } = require('../config');
const { authenticate, cookieName } = require('../middleware/auth');
const { isValidEmail, isValidLogin, isValidRegistration } = require('../validation');
const { source, accountTable, isAdminRole } = require('../auth-source');
const { createSupabaseAuth } = require('../supabase-auth');

const router = express.Router();
const supabaseAuth = createSupabaseAuth({ url: supabaseUrl, anonKey: supabaseAnonKey });
const magicLinkLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan tautan login. Coba lagi nanti.' },
});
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

router.post('/magic-link', magicLinkLimiter, async (req, res, next) => {
  const { email } = req.body || {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Email yang valid wajib diisi.' });
  }
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(503).json({ error: 'Login lewat email belum dikonfigurasi.' });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const { rows: accounts } = await pool.query(
      `SELECT role FROM ${accountTable} WHERE LOWER(BTRIM(email)) = $1`,
      [normalizedEmail],
    );
    if (accounts.length > 0 && isAdminRole(accounts[0].role)) {
      const redirectTo = new URL('/login.html', webOrigin).toString();
      await supabaseAuth.sendMagicLink(normalizedEmail, redirectTo);
    }

    return res.json({
      message: 'Jika email tersebut terdaftar untuk admin di Supabase Auth, tautan login akan dikirim.',
    });
  } catch (error) {
    if (error.status === 429) {
      return res.status(429).json({ error: 'Terlalu banyak permintaan tautan login. Coba lagi nanti.' });
    }
    return next(error);
  }
});

router.post('/magic-link/verify', async (req, res, next) => {
  const { access_token: accessToken } = req.body || {};
  if (typeof accessToken !== 'string' || accessToken.length < 20 || accessToken.length > 8192) {
    return res.status(400).json({ error: 'Tautan login tidak valid atau kedaluwarsa.' });
  }
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(503).json({ error: 'Login lewat email belum dikonfigurasi.' });
  }

  try {
    const authUser = await supabaseAuth.getUser(accessToken);
    if (
      !authUser
      || !isValidEmail(authUser.email)
      || !(authUser.email_confirmed_at || authUser.confirmed_at)
    ) {
      return res.status(401).json({ error: 'Tautan login tidak valid atau kedaluwarsa.' });
    }

    const normalizedEmail = authUser.email.trim().toLowerCase();
    const { rows: accounts } = await pool.query(
      `SELECT id, name, email, role, created_at FROM ${accountTable} WHERE LOWER(BTRIM(email)) = $1`,
      [normalizedEmail],
    );
    const user = accounts[0];
    if (!user || !isAdminRole(user.role)) {
      return res.status(403).json({ error: 'Akun ini tidak memiliki akses admin.' });
    }

    res.cookie(cookieName, issueToken(user.id), cookieOptions);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    if (error.status === 429) {
      return res.status(429).json({ error: 'Terlalu banyak permintaan verifikasi. Coba lagi nanti.' });
    }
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
