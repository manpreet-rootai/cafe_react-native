const { body } = require('express-validator');

exports.createOrderValidator = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.menuItemId').notEmpty().withMessage('Menu item ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('vendorId').notEmpty().withMessage('Vendor ID is required'),
  body('deliveryAddress').trim().notEmpty().withMessage('Delivery address is required'),
  body('deliveryPhone').trim().notEmpty().withMessage('Delivery phone is required'),
  body('deliveryLocation')
    .notEmpty()
    .withMessage('Delivery location is required')
    .custom((value) => {
      if (!value || typeof value !== 'object') {
        throw new Error('Delivery location must include coordinates');
      }
      if (typeof value.latitude !== 'number' || typeof value.longitude !== 'number') {
        throw new Error('Delivery location requires latitude and longitude');
      }
      return true;
    }),
  body('specialInstructions').optional().trim(),
  body('paymentMethod')
    .notEmpty()
    .withMessage('Payment method is required')
    .isIn(['upi', 'card', 'cod'])
    .withMessage('Invalid payment method'),
  body('paymentDetails').optional().isObject().withMessage('Payment details must be an object'),
  body('deliveryAddressDetails').optional().isObject().withMessage('Delivery address details must be an object'),
];

