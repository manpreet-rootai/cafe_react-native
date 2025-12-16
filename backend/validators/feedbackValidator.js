const { body } = require('express-validator');

exports.createFeedbackValidator = [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim(),
  body('type').optional().isIn(['menu_item', 'order', 'general']).withMessage('Invalid feedback type'),
  body('menuItemId').optional().notEmpty(),
  body('orderId').optional().notEmpty(),
];

