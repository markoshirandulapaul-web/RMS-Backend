// File: backend/routes/userRoutes.js
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyToken, restrictTo } = require('../middleware/authMiddleware');

// User Self-Service
router.get('/me', verifyToken, userController.getProfile);
router.put('/me', verifyToken, userController.updateProfile);
router.put('/change-password', verifyToken, userController.changePassword);



// Admin Operations
router.get('/', verifyToken, restrictTo('admin'), userController.getAllUsers); // ✅ Fetch all users
router.put('/:id/status', verifyToken, restrictTo('admin'), userController.toggleAccountStatus); // ✅ Activate/deactivate

module.exports = router;
