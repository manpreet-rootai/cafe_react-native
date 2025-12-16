const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const {
  getChatMessages,
  sendMessage,
  markAsRead,
} = require('../controllers/chatController');

// All chat routes require authentication
router.use(authMiddleware);

router.get('/:orderId', getChatMessages);
router.post('/:orderId', sendMessage);
router.put('/:orderId/read', markAsRead);

module.exports = router;

