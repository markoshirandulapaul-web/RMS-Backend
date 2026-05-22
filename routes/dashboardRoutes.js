// File: backend/routes/dashboardRoutes.js
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { verifyToken, restrictTo } = require('../middleware/authMiddleware');

router.get('/client', verifyToken, restrictTo('client'), dashboardController.clientDashboard);
router.get('/mover', verifyToken, restrictTo('mover'), dashboardController.moverDashboard);
router.get('/admin', verifyToken, restrictTo('admin'), dashboardController.adminDashboard);

module.exports = router;

