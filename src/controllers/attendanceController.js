const { pool } = require('../config/db');
const { isInsideGeofence } = require('../utils/geo');

/**
 * POST /api/attendance/location
 * Body: { latitude, longitude, timestamp? }
 *
 * The mobile app calls this repeatedly with the user's live GPS
 * position. The backend is the single source of truth: it loads
 * the user's assigned geofence, computes whether the point is
 * inside, and transitions attendance state:
 *
 *   - inside  + no open session  -> CHECK-IN  (create open log)
 *   - outside + open session     -> CHECK-OUT (close log, compute duration)
 *   - inside  + open session     -> no change (still present)
 *   - outside + no open session  -> no change (still away)
 *
 * This design is idempotent against repeated pings: sending the
 * same position many times will not create duplicate check-ins.
 */
async function reportLocation(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { latitude, longitude } = req.body;
    const userId = req.user.id;

    // 1. Load user + assigned geofence.
    const [userRows] = await conn.query(
      `SELECT u.id, u.geofence_id, g.name AS geofence_name,
              g.latitude, g.longitude, g.radius
       FROM users u
       LEFT JOIN geofences g ON g.id = u.geofence_id
       WHERE u.id = ?`,
      [userId]
    );

    if (userRows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    const user = userRows[0];

    if (!user.geofence_id) {
      return res.status(400).json({
        message: 'No geofence assigned to this user. Ask an admin to assign one.',
      });
    }

    const geofence = {
      id: user.geofence_id,
      name: user.geofence_name,
      latitude: user.latitude,
      longitude: user.longitude,
      radius: user.radius,
    };

    // 2. Compute inside/outside.
    const { inside, distance } = isInsideGeofence(latitude, longitude, geofence);

    // 3. Find current open session (if any).
    const [openRows] = await conn.query(
      `SELECT * FROM attendance_logs
       WHERE user_id = ? AND status = 'open'
       ORDER BY check_in_time DESC
       LIMIT 1`,
      [userId]
    );
    const openSession = openRows[0] || null;

    let event = 'none';
    let log = openSession;

    if (inside && !openSession) {
      // CHECK-IN
      const [result] = await conn.query(
        `INSERT INTO attendance_logs
           (user_id, geofence_id, work_date, check_in_time, check_in_lat, check_in_lng, status)
         VALUES (?, ?, CURDATE(), NOW(), ?, ?, 'open')`,
        [userId, geofence.id, latitude, longitude]
      );
      const [rows] = await conn.query('SELECT * FROM attendance_logs WHERE id = ?', [
        result.insertId,
      ]);
      log = rows[0];
      event = 'check-in';
    } else if (!inside && openSession) {
      // CHECK-OUT
      await conn.query(
        `UPDATE attendance_logs
         SET check_out_time = NOW(),
             duration_seconds = TIMESTAMPDIFF(SECOND, check_in_time, NOW()),
             status = 'closed'
         WHERE id = ?`,
        [openSession.id]
      );
      const [rows] = await conn.query('SELECT * FROM attendance_logs WHERE id = ?', [
        openSession.id,
      ]);
      log = rows[0];
      event = 'check-out';
    }

    return res.json({
      event, // 'check-in' | 'check-out' | 'none'
      inside,
      distance_meters: Math.round(distance),
      geofence: {
        id: geofence.id,
        name: geofence.name,
        radius: Number(geofence.radius),
      },
      session: log
        ? {
            id: log.id,
            check_in_time: log.check_in_time,
            check_out_time: log.check_out_time,
            duration_seconds: log.duration_seconds,
            status: log.status,
          }
        : null,
    });
  } catch (err) {
    return next(err);
  } finally {
    conn.release();
  }
}

/**
 * GET /api/attendance/status
 * Returns whether the user currently has an open session.
 */
async function currentStatus(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM attendance_logs
       WHERE user_id = ? AND status = 'open'
       ORDER BY check_in_time DESC LIMIT 1`,
      [req.user.id]
    );
    const open = rows[0] || null;
    return res.json({
      checked_in: Boolean(open),
      session: open
        ? {
            id: open.id,
            check_in_time: open.check_in_time,
            geofence_id: open.geofence_id,
          }
        : null,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/attendance/my?from=YYYY-MM-DD&to=YYYY-MM-DD
 * The authenticated user's own attendance logs.
 */
async function myLogs(req, res, next) {
  try {
    const { from, to } = req.query;
    const params = [req.user.id];
    let where = 'WHERE user_id = ?';
    if (from) {
      where += ' AND work_date >= ?';
      params.push(from);
    }
    if (to) {
      where += ' AND work_date <= ?';
      params.push(to);
    }
    const [rows] = await pool.query(
      `SELECT * FROM attendance_logs ${where} ORDER BY check_in_time DESC`,
      params
    );
    return res.json({ logs: rows });
  } catch (err) {
    return next(err);
  }
}

module.exports = { reportLocation, currentStatus, myLogs };
