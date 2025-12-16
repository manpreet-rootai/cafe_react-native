const express = require('express');
const router = express.Router();
const {
  getDashboard,
  getUsers,
  getUser,
  updateUserStatus,
  createOffer,
  getOffers,
  getAnalytics,
  streamLogins,
  getRecentLogins,
  createVendor,
  updateVendor,
  resetVendorPassword,
  getVendors,
  getVendor,
  deleteVendor,
} = require('../controllers/adminController');
const {
  forgotPasswordOTP,
  resetPasswordOTP,
} = require('../controllers/adminAuthController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const {
  adminForgotPasswordOTPValidator,
  adminResetPasswordOTPValidator,
} = require('../validators/authValidator');
const {
  createVendorValidator,
  updateVendorValidator,
  resetVendorPasswordValidator,
} = require('../validators/vendorValidator');
const {
  otpRateLimiter,
  passwordResetRateLimiter,
} = require('../middlewares/rateLimiter');

// Admin Authentication (Public - no auth required)
router.post('/forgot-password-otp', passwordResetRateLimiter, adminForgotPasswordOTPValidator, forgotPasswordOTP);
router.post('/reset-password-otp', passwordResetRateLimiter, adminResetPasswordOTPValidator, resetPasswordOTP);

// Admin Protected Routes
router.get('/dashboard', authMiddleware, roleMiddleware('admin'), getDashboard);
router.get('/users', authMiddleware, roleMiddleware('admin'), getUsers);
router.get('/users/:id', authMiddleware, roleMiddleware('admin'), getUser);
router.patch('/users/:id/status', authMiddleware, roleMiddleware('admin'), updateUserStatus);
router.post('/offers', authMiddleware, roleMiddleware('admin'), createOffer);
router.get('/offers', authMiddleware, roleMiddleware('admin'), getOffers);
router.get('/analytics', authMiddleware, roleMiddleware('admin'), getAnalytics);

// Vendor Management (Admin only)
router.post('/create-vendor', authMiddleware, roleMiddleware('admin'), createVendorValidator, createVendor);
router.get('/vendors', authMiddleware, roleMiddleware('admin'), getVendors);
router.get('/vendors/:id', authMiddleware, roleMiddleware('admin'), getVendor);
router.patch('/vendors/:id', authMiddleware, roleMiddleware('admin'), updateVendorValidator, updateVendor);
router.post('/vendors/:id/reset-password', authMiddleware, roleMiddleware('admin'), resetVendorPasswordValidator, resetVendorPassword);
router.delete('/vendors/:id', authMiddleware, roleMiddleware('admin'), deleteVendor);

// Real-time login monitoring
router.get('/login-stream', authMiddleware, roleMiddleware('admin'), streamLogins);
router.get('/recent-logins', authMiddleware, roleMiddleware('admin'), getRecentLogins);

module.exports = router;

