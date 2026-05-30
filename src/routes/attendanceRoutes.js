const express = require('express');
const { body } = require('express-validator');
const {
  reportLocation,
  currentStatus,
  myLogs,
} = require('../controllers/attendanceController');
const { handleValidation } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Mobile app pushes live GPS here.
router.post(
  '/location',
  [
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('latitude must be -90..90'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('longitude must be -180..180'),
  ],
  handleValidation,
  reportLocation
);

router.get('/status', currentStatus);
router.get('/my', myLogs);

module.exports = router;
