// File: backend/routes/costRoutes.js
const express = require('express');
const router = express.Router();
const costController = require('../controllers/costController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/estimate', verifyToken, costController.estimateCost);

module.exports = router;
