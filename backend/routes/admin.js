const express = require('express');
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const validRoles = new Set(['admin', 'user']);

router.use(authenticate, requireAdmin);

router.get('/users', async (req, res, next) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);

  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ error: 'page must be positive and limit must be between 1 and 100.' });
  }

  try {
    const offset = (page - 1) * limit;
    const { rows: users } = await pool.query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY id LIMIT $1 OFFSET $2',
      [limit, offset],
    );
    const { rows: counts } = await pool.query('SELECT COUNT(*) AS total FROM users');

    return res.json({ users, page, limit, total: counts[0].total });
  } catch (error) {
    return next(error);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  const userId = Number(req.params.id);
  const role = req.body && req.body.role;

  if (!Number.isInteger(userId) || userId < 1 || !validRoles.has(role)) {
    return res.status(400).json({ error: 'A valid user id and role (admin or user) are required.' });
  }

  if (userId === req.user.id && role !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own admin role.' });
  }

  let connection;
  try {
    connection = await pool.connect();
    await connection.query('BEGIN');
    const { rows: targetUsers } = await connection.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

    if (targetUsers.length === 0) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ error: 'User not found.' });
    }

    if (role === 'user') {
      const { rows: admins } = await connection.query('SELECT id FROM users WHERE role = $1 FOR UPDATE', ['admin']);
      const { rows: targetRoles } = await connection.query('SELECT role FROM users WHERE id = $1', [userId]);

      if (targetRoles[0].role === 'admin' && admins.length <= 1) {
        await connection.query('ROLLBACK');
        return res.status(409).json({ error: 'The last admin cannot be demoted.' });
      }
    }

    await connection.query('UPDATE users SET role = $1 WHERE id = $2', [role, userId]);
    await connection.query('COMMIT');
    return res.json({ message: 'User role updated.' });
  } catch (error) {
    if (connection) await connection.query('ROLLBACK');
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

router.delete('/users/:id', async (req, res, next) => {
  const userId = Number(req.params.id);

  if (!Number.isInteger(userId) || userId < 1) {
    return res.status(400).json({ error: 'A valid user id is required.' });
  }

  if (userId === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }

  let connection;
  try {
    connection = await pool.connect();
    await connection.query('BEGIN');
    const { rows: targetUsers } = await connection.query(
      'SELECT id, role FROM users WHERE id = $1 FOR UPDATE',
      [userId],
    );

    if (targetUsers.length === 0) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ error: 'User not found.' });
    }

    if (targetUsers[0].role === 'admin') {
      const { rows: admins } = await connection.query('SELECT id FROM users WHERE role = $1 FOR UPDATE', ['admin']);

      if (admins.length <= 1) {
        await connection.query('ROLLBACK');
        return res.status(409).json({ error: 'The last admin cannot be deleted.' });
      }
    }

    await connection.query('DELETE FROM users WHERE id = $1', [userId]);
    await connection.query('COMMIT');
    return res.json({ message: 'User deleted.' });
  } catch (error) {
    if (connection) await connection.query('ROLLBACK');
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
