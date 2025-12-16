const { body } = require('express-validator');
const mongoose = require('mongoose');

exports.createMenuItemValidator = [
  body('name').trim().notEmpty().withMessage('Menu item name is required'),
  body('categoryId').custom((value, { req }) => {
    const fallback = req.body.categoryName || req.body.category;
    if (!value && !fallback) {
      throw new Error('Category selection is required');
    }
    if (value && !mongoose.Types.ObjectId.isValid(value)) {
      throw new Error('Invalid category');
    }
    return true;
  }),
  body('categoryName').optional().trim(),
  body('category').optional().trim(),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('description').optional().trim(),
  body('preparationTime')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Preparation time must be a positive integer'),
];

