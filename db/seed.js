/**
 * Seeds a demo admin, a demo employee, and one geofence.
 * Usage: npm run seed   (run AFTER npm run migrate)
 *
 * Demo accounts:
 *   admin@demo.com / admin123   (role: admin)
 *   user@demo.com  / user123    (role: user, assigned to demo geofence)
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'attendance_db',
  });

  try {
    // Demo geofence (example: a point in Lahore, 200m radius).
    const [geoResult] = await conn.query(
      `INSERT INTO geofences (name, latitude, longitude, radius)
       VALUES (?, ?, ?, ?)`,
      ['Head Office', 31.5203690, 74.3587280, 200]
    );
    const geofenceId = geoResult.insertId;

    const adminHash = await bcrypt.hash('admin123', 10);
    const userHash = await bcrypt.hash('user123', 10);

    await conn.query(
      `INSERT INTO users (name, email, password_hash, role, geofence_id)
       VALUES (?, ?, ?, 'admin', NULL)`,
      ['Demo Admin', 'admin@demo.com', adminHash]
    );

    await conn.query(
      `INSERT INTO users (name, email, password_hash, role, geofence_id)
       VALUES (?, ?, ?, 'user', ?)`,
      ['Demo Employee', 'user@demo.com', userHash, geofenceId]
    );

    console.log('✓ Seed complete');
    console.log('  Admin: admin@demo.com / admin123');
    console.log('  User:  user@demo.com  / user123');
    console.log(`  Geofence "Head Office" (id=${geofenceId}) @ 31.5203690, 74.3587280 r=200m`);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      console.log('Seed data already exists — skipping.');
    } else {
      console.error('✗ Seed failed:', err.message);
      process.exitCode = 1;
    }
  } finally {
    await conn.end();
  }
})();
