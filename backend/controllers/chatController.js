const ChatMessage = require('../models/Chat');
const Order = require('../models/Order');
const User = require('../models/User');

/**
 * Get chat messages for an order
 * @route GET /api/chat/:orderId
 * @access Private
 */
exports.getChatMessages = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    // Verify user has access to this order
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Check if user is customer or delivery partner
    const isCustomer = order.userId?.toString() === userId;
    const isDeliveryPartner = order.deliveryPartnerId?.toString() === userId;

    if (!isCustomer && !isDeliveryPartner) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // Get messages
    const messages = await ChatMessage.find({ orderId })
      .populate('senderId', 'name profilePicture')
      .populate('receiverId', 'name profilePicture')
      .sort({ timestamp: 1 })
      .limit(100);

    // Mark messages as read
    await ChatMessage.updateMany(
      {
        orderId,
        receiverId: userId,
        read: false,
      },
      {
        read: true,
        readAt: new Date(),
      }
    );

    res.json({
      success: true,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Send a chat message
 * @route POST /api/chat/:orderId
 * @access Private
 */
exports.sendMessage = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { message } = req.body;
    const userId = req.user.id;

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }

    // Verify user has access to this order
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Determine receiver
    const isCustomer = order.userId?.toString() === userId;
    const isDeliveryPartner = order.deliveryPartnerId?.toString() === userId;

    if (!isCustomer && !isDeliveryPartner) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const receiverId = isCustomer
      ? order.deliveryPartnerId
      : order.userId;

    if (!receiverId) {
      return res.status(400).json({ success: false, message: 'Receiver not found' });
    }

    // Create message
    const chatMessage = new ChatMessage({
      orderId,
      senderId: userId,
      receiverId,
      message: message.trim(),
      timestamp: new Date(),
    });

    await chatMessage.save();

    // Populate sender info
    await chatMessage.populate('senderId', 'name profilePicture');

    // Emit via Socket.IO (handled in server.js)
    const io = req.app.get('io');
    if (io) {
      io.to(`order:${orderId}`).emit('receive_message', {
        orderId,
        message: chatMessage.toObject(),
      });
    }

    res.json({
      success: true,
      data: chatMessage,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mark messages as read
 * @route PUT /api/chat/:orderId/read
 * @access Private
 */
exports.markAsRead = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    await ChatMessage.updateMany(
      {
        orderId,
        receiverId: userId,
        read: false,
      },
      {
        read: true,
        readAt: new Date(),
      }
    );

    res.json({ success: true, message: 'Messages marked as read' });
  } catch (error) {
    next(error);
  }
};

