// File: backend/routes/reviewRoutes.js
const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { verifyToken, restrictTo } = require('../middleware/authMiddleware');

router.post('/', verifyToken, restrictTo('client'), reviewController.submitReview);
router.get('/mover/:moverId', verifyToken, reviewController.getMoverReviews);
router.get('/service/:serviceId', verifyToken, reviewController.getServiceReviews);
router.put('/toggle-flag/:id', verifyToken, restrictTo('admin'), reviewController.toggleFlagReview);
// routes/reviewRoutes.js
router.get('/admin/all', verifyToken, restrictTo('admin'), reviewController.getAllReviews);

//router.put('/flag/:id', verifyToken, restrictTo('admin'), reviewController.flagReview);

module.exports = router;


