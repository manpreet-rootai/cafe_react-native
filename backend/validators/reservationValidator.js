const { body } = require('express-validator');

exports.createReservationValidator = [
  body('restaurantId').trim().notEmpty().withMessage('Restaurant is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('time')
    .matches(/^\d{2}:\d{2}$/)
    .withMessage('Time must be in HH:mm format'),
  body('seats')
    .isInt({ min: 1 })
    .withMessage('Number of seats must be at least 1'),
  body('specialNote').optional().trim(),
];

