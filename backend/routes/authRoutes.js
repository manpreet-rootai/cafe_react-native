const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateProfile,
  sendEmailOTP,
  verifyEmailOTP,
  forgotPasswordOTP,
  verifyResetOTP,
  resetPasswordOTP,
  forgotPasswordLink,
  getResetPassword,
  resetPasswordLink,
  changePassword,
} = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');
const {
  registerValidator,
  loginValidator,
  sendEmailOTPValidator,
  verifyEmailOTPValidator,
  forgotPasswordOTPValidator,
  verifyResetOTPValidator,
  resetPasswordOTPValidator,
  forgotPasswordLinkValidator,
  resetPasswordLinkValidator,
  changePasswordValidator,
} = require('../validators/authValidator');
const {
  registerRateLimiter,
  loginRateLimiter,
  otpRateLimiter,
  passwordResetRateLimiter,
} = require('../middlewares/rateLimiter');

// Debug: confirm router is loaded and accessible
console.log('[authRoutes] router loaded');

// Debug: log auth route traffic to verify mounting
router.use((req, _res, next) => {
  console.log(`[authRoutes] ${req.method} ${req.originalUrl}`);
  next();
});

// Temporary debug endpoint to verify POST handler reachability
router.post('/login-test', (_req, res) => {
  res.json({
    message: 'LOGIN ROUTE HIT',
    expectedLoginPath: '/api/auth/login',
    method: 'POST',
  });
});

// Temporary debug endpoint to verify mounting and reachability
router.get('/__debug-login-route', (_req, res) => {
  res.json({
    message: 'LOGIN ROUTE HIT',
    expectedLoginPath: '/api/auth/login',
    method: 'POST',
  });
});

// Registration & Login
router.post('/register', registerRateLimiter, registerValidator, register);
router.post('/login', loginRateLimiter, loginValidator, login);

// Email Verification
router.post('/send-email-otp', otpRateLimiter, sendEmailOTPValidator, sendEmailOTP);
router.post('/verify-email-otp', otpRateLimiter, verifyEmailOTPValidator, verifyEmailOTP);

// Password Reset (OTP)
router.post('/forgot-password-otp', passwordResetRateLimiter, forgotPasswordOTPValidator, forgotPasswordOTP);
router.post('/verify-reset-otp', otpRateLimiter, verifyResetOTPValidator, verifyResetOTP);
router.post('/reset-password-otp', passwordResetRateLimiter, resetPasswordOTPValidator, resetPasswordOTP);

// Password Reset (Link)
router.post('/forgot-password-link', passwordResetRateLimiter, forgotPasswordLinkValidator, forgotPasswordLink);
router.get('/reset-password/:token', getResetPassword);
router.post('/reset-password-link', passwordResetRateLimiter, resetPasswordLinkValidator, resetPasswordLink);

// Protected routes
router.get('/me', authMiddleware, getMe);
router.patch('/profile', authMiddleware, upload.single('profilePicture'), updateProfile);
router.patch('/change-password', authMiddleware, changePasswordValidator, changePassword);

module.exports = router;
