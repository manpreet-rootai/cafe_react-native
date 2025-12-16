const { body } = require('express-validator');

exports.createVendorValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').optional().trim(),
  body('cafeName').trim().notEmpty().withMessage('Restaurant name is required'),
  body('location').optional().trim(),
  body('latitude').optional().isFloat().withMessage('Latitude must be a valid number'),
  body('longitude').optional().isFloat().withMessage('Longitude must be a valid number'),
  body('cuisines').optional(),
  body('priceForOne').optional().isFloat({ min: 0 }).withMessage('Price must be a valid number'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
];

exports.updateVendorValidator = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('phone').optional().trim(),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('cafeName').optional().trim(),
  body('location').optional().trim(),
  body('latitude').optional().isFloat().withMessage('Latitude must be a valid number'),
  body('longitude').optional().isFloat().withMessage('Longitude must be a valid number'),
  body('cuisines').optional(),
  body('priceForOne').optional().isFloat({ min: 0 }).withMessage('Price must be a valid number'),
  body('isOpen').optional().isBoolean().withMessage('isOpen must be a boolean'),
];

exports.resetVendorPasswordValidator = [
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

