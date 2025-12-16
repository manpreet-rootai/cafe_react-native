const express = require('express');
const router = express.Router();
const {
  createOrder,
  getOrders,
  getOrder,
  updateOrderStatus,
  assignDeliveryPartner,
  confirmPayment,
  sendArrivalNotification,
  requestCancellation,
  submitOrderRating,
} = require('../controllers/orderController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { createOrderValidator } = require('../validators/orderValidator');

router.post('/', authMiddleware, roleMiddleware('customer'), createOrderValidator, createOrder);
router.get('/', authMiddleware, getOrders);
router.get('/:id', authMiddleware, getOrder);
router.patch(
  '/:id/status',
  authMiddleware,
  roleMiddleware('vendor', 'delivery_partner', 'admin'),
  updateOrderStatus
);
router.patch(
  '/:id/assign-delivery',
  authMiddleware,
  roleMiddleware('vendor', 'admin'),
  assignDeliveryPartner
);
router.post(
  '/:id/confirm-payment',
  authMiddleware,
  roleMiddleware('customer'),
  confirmPayment
);
router.post(
  '/:id/cancel-request',
  authMiddleware,
  roleMiddleware('customer'),
  requestCancellation
);
router.post(
  '/:id/arrived-notification',
  authMiddleware,
  roleMiddleware('delivery_partner'),
  sendArrivalNotification
);
router.post(
  '/:id/ratings',
  authMiddleware,
  roleMiddleware('customer'),
  submitOrderRating
);

module.exports = router;

