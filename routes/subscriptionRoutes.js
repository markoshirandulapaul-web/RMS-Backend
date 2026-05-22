const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscriptionController');
const { verifyToken, restrictTo } = require('../middleware/authMiddleware');

// CREATE subscription (public)
router.post('/', subscriptionController.createSubscription);

// GET all subscriptions (admin only)
router.get('/', verifyToken, restrictTo('admin'), subscriptionController.getAllSubscriptions);

router.get('/export', verifyToken, restrictTo('admin'), subscriptionController.exportSubscriptions);

// DELETE subscription (admin only)
router.delete('/:id', verifyToken, restrictTo('admin'), subscriptionController.deleteSubscription);

module.exports = router;

