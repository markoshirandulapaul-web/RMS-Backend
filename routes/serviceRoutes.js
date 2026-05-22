// File: backend/routes/serviceRoutes.js
const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/serviceController');
const upload = require('../middleware/upload');
const { verifyToken, restrictTo } = require('../middleware/authMiddleware');
const { optionalAuth } = require('../middleware/optionalAuth');

// 🌐 Public or logged-in access
router.get('/', optionalAuth, serviceController.getAllServices);
router.get('/:id', serviceController.getServiceById);

// 🛡️ Protected (Admin + Mover)
router.post(
  '/',
  verifyToken,
  restrictTo('admin', 'mover'),
  upload.single('image'),
  serviceController.createService
);

router.put(
  '/:id',
  verifyToken,
  restrictTo('admin', 'mover'),
  upload.single('image'),
  serviceController.updateService
);

router.delete(
  '/:id',
  verifyToken,
  restrictTo('admin', 'mover'),
  serviceController.deleteService
);

// 🆕 Moderation (Admin only)
router.patch(
  '/:id/status',
  verifyToken,
  restrictTo('admin'),
  serviceController.updateServiceStatus // Optional fallback
);

router.patch(
  '/:id/approve',
  verifyToken,
  restrictTo('admin'),
  serviceController.approveService
);

router.patch(
  '/:id/reject',
  verifyToken,
  restrictTo('admin'),
  serviceController.rejectService
);

module.exports = router;
