const { pool } = require('../config/db');

// GET /api/users  (admin)
// Lists all users with their assigned geofence name (for the
// admin dashboard's assignment UI).
async function listUsers(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.geofence_id,
              g.name AS geofence_name, u.created_at
       FROM users u
       LEFT JOIN geofences g ON g.id = u.geofence_id
       ORDER BY u.name`
    );
    return res.json({ users: rows });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listUsers };
