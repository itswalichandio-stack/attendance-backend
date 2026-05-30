const { pool } = require('../config/db');

/**
 * GET /api/reports/daily?date=YYYY-MM-DD
 * One row per user with their sessions and total time for the day.
 * Admins see everyone; regular users see only themselves.
 */
async function dailyReport(req, res, next) {
  try {
    const date = req.query.date || new Date().toISOString().slice(0, 10);

    const params = [date];
    let userFilter = '';
    if (req.user.role !== 'admin') {
      userFilter = 'AND a.user_id = ?';
      params.push(req.user.id);
    }

    const [rows] = await pool.query(
      `SELECT
         a.user_id,
         u.name  AS user_name,
         u.email AS user_email,
         g.name  AS geofence_name,
         COUNT(*)                       AS sessions,
         MIN(a.check_in_time)           AS first_check_in,
         MAX(a.check_out_time)          AS last_check_out,
         COALESCE(SUM(a.duration_seconds), 0) AS total_seconds
       FROM attendance_logs a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN geofences g ON g.id = a.geofence_id
       WHERE a.work_date = ? ${userFilter}
       GROUP BY a.user_id, u.name, u.email, g.name
       ORDER BY u.name`,
      params
    );

    return res.json({
      date,
      report: rows.map((r) => ({
        ...r,
        total_hours: +(r.total_seconds / 3600).toFixed(2),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/reports/monthly?month=YYYY-MM
 * Per-user summary for the month: days present + total hours.
 */
async function monthlyReport(req, res, next) {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7); // YYYY-MM

    const params = [month];
    let userFilter = '';
    if (req.user.role !== 'admin') {
      userFilter = 'AND a.user_id = ?';
      params.push(req.user.id);
    }

    const [rows] = await pool.query(
      `SELECT
         a.user_id,
         u.name  AS user_name,
         u.email AS user_email,
         COUNT(DISTINCT a.work_date)          AS days_present,
         COUNT(*)                             AS total_sessions,
         COALESCE(SUM(a.duration_seconds), 0) AS total_seconds
       FROM attendance_logs a
       JOIN users u ON u.id = a.user_id
       WHERE DATE_FORMAT(a.work_date, '%Y-%m') = ? ${userFilter}
       GROUP BY a.user_id, u.name, u.email
       ORDER BY u.name`,
      params
    );

    return res.json({
      month,
      report: rows.map((r) => ({
        ...r,
        total_hours: +(r.total_seconds / 3600).toFixed(2),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/reports/location?date=YYYY-MM-DD  (admin)
 * Attendance grouped by geofence/location.
 */
async function locationReport(req, res, next) {
  try {
    const date = req.query.date; // optional; if absent, all-time
    const params = [];
    let dateFilter = '';
    if (date) {
      dateFilter = 'WHERE a.work_date = ?';
      params.push(date);
    }

    const [rows] = await pool.query(
      `SELECT
         g.id   AS geofence_id,
         g.name AS geofence_name,
         COUNT(DISTINCT a.user_id)            AS unique_users,
         COUNT(*)                             AS total_sessions,
         COALESCE(SUM(a.duration_seconds), 0) AS total_seconds
       FROM geofences g
       LEFT JOIN attendance_logs a ON a.geofence_id = g.id ${dateFilter}
       GROUP BY g.id, g.name
       ORDER BY g.name`,
      params
    );

    return res.json({
      date: date || 'all-time',
      report: rows.map((r) => ({
        ...r,
        total_hours: +(r.total_seconds / 3600).toFixed(2),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { dailyReport, monthlyReport, locationReport };
