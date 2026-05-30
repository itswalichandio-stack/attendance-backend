const { pool } = require('../config/db');

// GET /api/geofences  (admin)
async function listGeofences(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM geofences ORDER BY id DESC');
    return res.json({ geofences: rows });
  } catch (err) {
    return next(err);
  }
}

// GET /api/geofences/:id  (admin)
async function getGeofence(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM geofences WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Geofence not found' });
    }
    return res.json({ geofence: rows[0] });
  } catch (err) {
    return next(err);
  }
}

// POST /api/geofences  (admin)
async function createGeofence(req, res, next) {
  try {
    const { name, latitude, longitude } = req.body;
    const radius = req.body.radius || Number(process.env.DEFAULT_GEOFENCE_RADIUS) || 150;

    const [result] = await pool.query(
      `INSERT INTO geofences (name, latitude, longitude, radius)
       VALUES (?, ?, ?, ?)`,
      [name, latitude, longitude, radius]
    );
    const [rows] = await pool.query('SELECT * FROM geofences WHERE id = ?', [result.insertId]);
    return res.status(201).json({ geofence: rows[0] });
  } catch (err) {
    return next(err);
  }
}

// PUT /api/geofences/:id  (admin)
async function updateGeofence(req, res, next) {
  try {
    const { name, latitude, longitude, radius } = req.body;
    const [result] = await pool.query(
      `UPDATE geofences
       SET name = COALESCE(?, name),
           latitude = COALESCE(?, latitude),
           longitude = COALESCE(?, longitude),
           radius = COALESCE(?, radius)
       WHERE id = ?`,
      [name ?? null, latitude ?? null, longitude ?? null, radius ?? null, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Geofence not found' });
    }
    const [rows] = await pool.query('SELECT * FROM geofences WHERE id = ?', [req.params.id]);
    return res.json({ geofence: rows[0] });
  } catch (err) {
    return next(err);
  }
}

// DELETE /api/geofences/:id  (admin)
async function deleteGeofence(req, res, next) {
  try {
    const [result] = await pool.query('DELETE FROM geofences WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Geofence not found' });
    }
    return res.json({ message: 'Geofence deleted' });
  } catch (err) {
    return next(err);
  }
}

// POST /api/geofences/:id/assign  (admin)  body: { user_id }
async function assignUser(req, res, next) {
  try {
    const geofenceId = req.params.id;
    const { user_id } = req.body;

    const [geo] = await pool.query('SELECT id FROM geofences WHERE id = ?', [geofenceId]);
    if (geo.length === 0) {
      return res.status(404).json({ message: 'Geofence not found' });
    }

    const [result] = await pool.query('UPDATE users SET geofence_id = ? WHERE id = ?', [
      geofenceId,
      user_id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    return res.json({ message: 'User assigned to geofence', user_id, geofence_id: Number(geofenceId) });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listGeofences,
  getGeofence,
  createGeofence,
  updateGeofence,
  deleteGeofence,
  assignUser,
};
