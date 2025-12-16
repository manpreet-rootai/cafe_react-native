const { body } = require('express-validator');

exports.registerValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Please include a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').optional().isString().withMessage('Phone must be a string'),
  // Role validation is handled in the controller to allow normalization
  body('role').optional().isString().withMessage('Role must be a string'),
];

exports.loginValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
  body('password').notEmpty().withMessage('Password is required'),
];

exports.sendEmailOTPValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
];

exports.verifyEmailOTPValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be a 6-digit number'),
];

exports.forgotPasswordOTPValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
];

exports.verifyResetOTPValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be a 6-digit number'),
];

exports.resetPasswordOTPValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be a 6-digit number'),
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

exports.forgotPasswordLinkValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
];

exports.resetPasswordLinkValidator = [
  body('token').notEmpty().withMessage('Token is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

exports.changePasswordValidator = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

// Admin validators
exports.adminForgotPasswordOTPValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
];

exports.adminResetPasswordOTPValidator = [
  body('email').isEmail().withMessage('Please include a valid email'),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be a 6-digit number'),
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

