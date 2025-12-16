const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');
const {
  getProfile,
  updateProfile,
  getPickupRequests,
  respondToPickupRequest,
  getAssignedOrders,
  updateLocation,
  updateOrderLocation,
} = require('../controllers/deliveryController');

// All delivery routes require authentication + delivery role
router.use(authMiddleware);
router.use(roleMiddleware('delivery_partner'));

router.get('/profile', getProfile);
router.patch('/profile', upload.single('profileImage'), updateProfile);

router.get('/pickup-requests', getPickupRequests);
router.patch('/pickup-requests/:id/respond', respondToPickupRequest);

router.get('/orders', getAssignedOrders);
router.post('/location', updateLocation);
router.post('/update-location', updateOrderLocation);

module.exports = router;


