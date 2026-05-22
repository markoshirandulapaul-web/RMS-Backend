// File: backend/routes/contactRoutes.js
const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contactController');
const { verifyToken, restrictTo } = require('../middleware/authMiddleware');

// Public route
router.post('/', contactController.submitContact);

// Admin only to view all contacts
router.get('/', verifyToken, restrictTo('admin'), contactController.getAllContacts);

// Admin updates contact status
router.patch(
  '/:id/status',
  verifyToken,
  restrictTo('admin'),
  contactController.updateContactStatus
);

module.exports = router;
