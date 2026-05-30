const express = require('express');
const {
  dailyReport,
  monthlyReport,
  locationReport,
} = require('../controllers/reportController');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Daily & monthly: admins see all, users see their own (enforced in controller).
router.get('/daily', dailyReport);
router.get('/monthly', monthlyReport);

// Location-wise report is admin-only.
router.get('/location', requireAdmin, locationReport);

module.exports = router;
