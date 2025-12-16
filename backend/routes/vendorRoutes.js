const express = require('express');
const router = express.Router();
const {
  getDeliveryPartners,
  getVendorProfile,
  updateVendorProfile,
  getVendorOffers,
  createVendorOffer,
  updateVendorOffer,
  deleteVendorOffer,
  getNearbyDeliveryPartners,
  sendPickupRequest,
  getVendorPickupRequests,
  updateOrderStatus,
  getVendorDashboard,
  respondToCancellation,
  logoutVendor,
} = require('../controllers/vendorController');
const {
  createCategory,
  getCategories,
  deleteCategory,
} = require('../controllers/categoryController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');

// All routes require vendor authentication
router.use(authMiddleware);
router.use(roleMiddleware('vendor'));

// Profile routes
router.get('/profile', getVendorProfile);
router.patch(
  '/profile',
  upload.fields([
    { name: 'restaurantImage', maxCount: 1 },
  ]),
  updateVendorProfile
);

// Dashboard
router.get('/dashboard', getVendorDashboard);

// Offers routes
router.get('/offers', getVendorOffers);
router.post('/offers', createVendorOffer);
router.put('/offers/:id', updateVendorOffer);
router.delete('/offers/:id', deleteVendorOffer);

// Category routes
router.post('/create-category', createCategory);
router.get('/categories', getCategories);
router.delete('/delete-category/:id', deleteCategory);

// Delivery partners routes
router.get('/delivery-partners', getDeliveryPartners);
router.get('/nearby-delivery-partners', getNearbyDeliveryPartners);
router.post('/pickup-requests', sendPickupRequest);
router.get('/pickup-requests', getVendorPickupRequests);

// Order routes
router.patch('/orders/:id/status', updateOrderStatus);
router.patch('/orders/:id/cancel-response', respondToCancellation);

// Logout
router.post('/logout', logoutVendor);

module.exports = router;

