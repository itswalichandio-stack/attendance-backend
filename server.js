require('dotenv').config();
const app = require('./src/app');
const { assertConnection } = require('./src/config/db');

const PORT = process.env.PORT || 4000;

(async () => {
  try {
    await assertConnection();
    console.log('✓ Connected to MySQL');
    app.listen(PORT, () => {
      console.log(`✓ Attendance API running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('✗ Failed to start server:', err.message);
    console.error('  Check your .env DB settings and that MySQL is running.');
    process.exit(1);
  }
})();
