// File: backend/routes/bookingRoutes.js
const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { verifyToken, restrictTo } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload'); // ✅ add multer config

// CLIENT actions
router.post(
  '/',
  verifyToken,
  restrictTo('client'),
  upload.array('images', 3), // ✅ accept up to 3 images
  bookingController.createBooking
);

// CLIENT detailed bookings
router.get(
  '/client/detailed',
  verifyToken,
  restrictTo('client'),
  bookingController.getClientBookingsWithDetails
);

router.get('/my', verifyToken, restrictTo('client'), bookingController.getClientBookings);
router.put('/cancel/:id', verifyToken, restrictTo('client'), bookingController.cancelBooking);
router.patch('/:id/reviewed', verifyToken, restrictTo('client'), bookingController.markAsReviewed);

// MOVER actions
router.get('/mover', verifyToken, restrictTo('mover'), bookingController.getMoverBookings);
router.put('/status/:id', verifyToken, restrictTo('mover'), bookingController.updateBookingStatus);
router.get('/mover/detailed', verifyToken, restrictTo('mover'), bookingController.getMoverBookingsWithDetails);


// ADMIN actions
router.get('/all', verifyToken, restrictTo('admin'), bookingController.getAllBookings);
router.get(
  '/all-details',
  verifyToken,
  restrictTo('admin'),
  bookingController.getAllBookingsWithDetails
);



module.exports = router;
