// File: backend/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh', authController.refreshToken);

// ✅ New endpoint for checking email, phone, and name uniqueness
router.post('/check-unique', authController.checkUnique);

// Add this below existing routes
router.post('/check-unique-user', authController.checkUniqueUser);

module.exports = router;
