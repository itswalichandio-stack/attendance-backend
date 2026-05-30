const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    geofence_id: row.geofence_id,
  };
}

// POST /api/auth/signup
async function signup(req, res, next) {
  try {
    const { name, email, password, role, geofence_id } = req.body;

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    // Only allow 'admin' if explicitly requested; default 'user'.
    const safeRole = role === 'admin' ? 'admin' : 'user';

    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, geofence_id)
       VALUES (?, ?, ?, ?, ?)`,
      [name, email, password_hash, safeRole, geofence_id || null]
    );

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    const user = rows[0];
    const token = signToken(user);

    return res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signToken(user);
    return res.json({ token, user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
}

// GET /api/auth/me
async function me(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT u.*, g.name AS geofence_name, g.latitude, g.longitude, g.radius
       FROM users u
       LEFT JOIN geofences g ON g.id = u.geofence_id
       WHERE u.id = ?`,
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    const row = rows[0];
    return res.json({
      user: publicUser(row),
      geofence: row.geofence_id
        ? {
            id: row.geofence_id,
            name: row.geofence_name,
            latitude: Number(row.latitude),
            longitude: Number(row.longitude),
            radius: Number(row.radius),
          }
        : null,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { signup, login, me };
