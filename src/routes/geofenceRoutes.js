const express = require('express');
const { body } = require('express-validator');
const {
  listGeofences,
  getGeofence,
  createGeofence,
  updateGeofence,
  deleteGeofence,
  assignUser,
} = require('../controllers/geofenceController');
const { handleValidation } = require('../middleware/errorHandler');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// All geofence management requires an authenticated admin.
router.use(authenticate, requireAdmin);

router.get('/', listGeofences);
router.get('/:id', getGeofence);

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('latitude must be -90..90'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('longitude must be -180..180'),
    body('radius').optional().isInt({ min: 1 }).withMessage('radius must be a positive integer'),
  ],
  handleValidation,
  createGeofence
);

router.put(
  '/:id',
  [
    body('name').optional().trim().notEmpty(),
    body('latitude').optional().isFloat({ min: -90, max: 90 }),
    body('longitude').optional().isFloat({ min: -180, max: 180 }),
    body('radius').optional().isInt({ min: 1 }),
  ],
  handleValidation,
  updateGeofence
);

router.delete('/:id', deleteGeofence);

router.post(
  '/:id/assign',
  [body('user_id').isInt().withMessage('user_id is required')],
  handleValidation,
  assignUser
);

module.exports = router;
