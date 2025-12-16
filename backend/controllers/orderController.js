const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const User = require('../models/User');
const { validationResult } = require('express-validator');
const { sendOrderPickedUpEmail } = require('../utils/emailService');

// @desc    Create new order
// @route   POST /api/orders
// @access  Private (User)
exports.createOrder = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const errorList = errors.array();
      return res.status(400).json({
        success: false,
        message: errorList[0]?.msg || 'Validation error',
        errors: errorList,
      });
    }

    const {
      items,
      vendorId,
      deliveryAddress,
      deliveryPhone,
      specialInstructions,
      paymentMethod,
      paymentDetails,
      deliveryLocation,
    } = req.body;

    const allowedPaymentMethods = ['upi', 'card', 'cod'];
    const normalizedPaymentMethod = (paymentMethod || 'cod').toLowerCase();

    if (!allowedPaymentMethods.includes(normalizedPaymentMethod)) {
      return res.status(400).json({
        success: false,
        message: `Invalid payment method. Allowed: ${allowedPaymentMethods.join(', ')}`,
      });
    }

    const normalizedPaymentDetails = {};

    if (normalizedPaymentMethod === 'upi') {
      const upiId = paymentDetails?.upiId?.trim();
      if (!upiId) {
        return res.status(400).json({
          success: false,
          message: 'UPI ID is required for UPI payments',
        });
      }
      normalizedPaymentDetails.upiId = upiId.toLowerCase();
    }

    if (normalizedPaymentMethod === 'card') {
      const { cardHolder, cardNumber, cardExpiry } = paymentDetails || {};
      if (!cardHolder || !cardNumber || cardNumber.length < 4 || !cardExpiry) {
        return res.status(400).json({
          success: false,
          message: 'Card holder name, card number and expiry are required for card payments',
        });
      }
      normalizedPaymentDetails.cardHolder = cardHolder.trim();
      normalizedPaymentDetails.cardLast4 = cardNumber.slice(-4);
      normalizedPaymentDetails.cardExpiry = cardExpiry.trim();
    }

    // Validate items and calculate total
    let totalPrice = 0;
    const orderItems = [];

    for (const item of items) {
      const menuItem = await MenuItem.findById(item.menuItemId);
      if (!menuItem || !menuItem.isAvailable) {
        return res.status(400).json({ 
          success: false, 
          message: `Menu item ${item.menuItemId} not found or unavailable` 
        });
      }

      const itemTotal = menuItem.price * item.quantity;
      totalPrice += itemTotal;

      orderItems.push({
        menuItemId: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: item.quantity,
      });
    }

    const normalizedLocation =
      deliveryLocation && typeof deliveryLocation === 'object'
        ? {
            fullAddress: deliveryLocation.fullAddress || deliveryAddress,
            area: deliveryLocation.area || '',
            city: deliveryLocation.city || '',
            state: deliveryLocation.state || '',
            pincode: deliveryLocation.pincode || '',
            country: deliveryLocation.country || 'India',
            latitude: Number(deliveryLocation.latitude),
            longitude: Number(deliveryLocation.longitude),
            landmark: deliveryLocation.landmark || '',
          }
        : null;

    // Create order
    const order = await Order.create({
      userId: req.user.id,
      vendorId,
      items: orderItems,
      totalPrice,
      deliveryAddress,
      deliveryPhone,
      deliveryLocation: normalizedLocation,
      specialInstructions,
      status: 'pending',
      paymentStatus: normalizedPaymentMethod === 'cod' ? 'pending' : 'paid',
      paymentMethod: normalizedPaymentMethod,
      paymentDetails: normalizedPaymentDetails,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('orderCreated', {
        orderId: order._id,
        vendorId: order.vendorId,
        userId: order.userId,
        totalPrice: order.totalPrice,
        paymentMethod: order.paymentMethod,
      });
      
      // Emit analytics update for admin dashboards
      io.emit('analyticsUpdate', {
        type: 'orderCreated',
        orderId: order._id,
        totalPrice: order.totalPrice,
        paymentStatus: order.paymentStatus,
        status: order.status,
      });
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all orders
// @route   GET /api/orders
// @access  Private
exports.getOrders = async (req, res, next) => {
  try {
    let query = {};

    // Filter by role
    if (req.user.role === 'customer') {
      query.userId = req.user.id;
    } else if (req.user.role === 'vendor') {
      query.vendorId = req.user.id;
    } else if (req.user.role === 'delivery_partner') {
      query.deliveryPartnerId = req.user.id;
    }
    // Admin can see all orders

    const orders = await Order.find(query)
      .populate('userId', 'name email phone profilePicture')
      .populate('vendorId', 'name vendorInfo profilePicture')
      .populate('deliveryPartnerId', 'name phone profilePicture deliveryInfo')
      .populate('items.menuItemId', 'name image imageUrl')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single order
// @route   GET /api/orders/:id
// @access  Private
exports.getOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('userId', 'name email phone profilePicture')
      .populate('vendorId', 'name vendorInfo profilePicture')
      .populate('deliveryPartnerId', 'name phone profilePicture deliveryInfo')
      .populate('items.menuItemId', 'name image imageUrl description');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Check authorization
    if (
      req.user.role !== 'admin' &&
      order.userId._id.toString() !== req.user.id &&
      order.vendorId._id.toString() !== req.user.id &&
      (order.deliveryPartnerId && order.deliveryPartnerId._id.toString() !== req.user.id)
    ) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status
// @route   PATCH /api/orders/:id/status
// @access  Private (Vendor/Delivery/Admin)
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Authorization checks
    if (req.user.role === 'vendor' && order.vendorId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (req.user.role === 'delivery_partner' && order.deliveryPartnerId?.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    // Validate status transitions
    const validStatuses = ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const oldStatus = order.status;
    order.deliveryTimeline = order.deliveryTimeline || {};

    if (status === 'out_for_delivery' && !order.deliveryTimeline.pickedUpAt) {
      order.deliveryTimeline.pickedUpAt = new Date();
      
      // Send email notification to customer when order is picked up
      try {
        const customer = await User.findById(order.userId);
        if (customer && customer.email) {
          await sendOrderPickedUpEmail(
            customer.email,
            customer.name,
            order._id.toString(),
            {
              deliveryAddress: order.deliveryAddress,
              totalPrice: order.totalPrice,
            }
          );
          console.log(`✅ Order picked up email sent to ${customer.email}`);
        }
      } catch (emailError) {
        console.error('Failed to send order picked up email:', emailError);
        // Don't fail the request if email fails
      }
    }
    if (status === 'delivered') {
      order.deliveryTimeline.deliveredAt = new Date();
    }

    order.status = status;
    await order.save();
    await order.populate('deliveryPartnerId', 'name phone profilePicture deliveryInfo');

    // Send notification when order is delivered
      const io = req.app.get('io');
      if (io) {
      if (status === 'delivered' && oldStatus !== 'delivered') {
        io.emit(`orderDelivered:${order.userId}`, {
          orderId: order._id,
          message: 'Your order has been delivered!',
        });
      }
      
      // Emit order status update for real-time tracking
      io.to(`order:${order._id}`).emit('orderStatusUpdate', {
        orderId: order._id,
        status: order.status,
      });
      
      // Emit analytics update for admin dashboards
      io.emit('analyticsUpdate', {
        type: 'orderStatusUpdate',
        orderId: order._id,
        oldStatus,
        newStatus: status,
        totalPrice: order.totalPrice,
        paymentStatus: order.paymentStatus,
      });
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Assign delivery partner
// @route   PATCH /api/orders/:id/assign-delivery
// @access  Private (Vendor/Admin)
exports.assignDeliveryPartner = async (req, res, next) => {
  try {
    const { deliveryPartnerId } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Check authorization
    if (req.user.role === 'vendor' && order.vendorId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    // Verify delivery partner exists and is active
    const deliveryPartner = await User.findById(deliveryPartnerId);
    if (!deliveryPartner || deliveryPartner.role !== 'delivery_partner' || !deliveryPartner.isActive) {
      return res.status(400).json({ success: false, message: 'Invalid delivery partner' });
    }

    order.deliveryPartnerId = deliveryPartnerId;
    if (order.status === 'ready') {
      order.status = 'out_for_delivery';
    }
    await order.save();

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit food/delivery ratings for an order
// @route   POST /api/orders/:id/ratings
// @access  Private (Customer)
exports.submitOrderRating = async (req, res, next) => {
  try {
    const { foodRating, deliveryRating, comment } = req.body;
    const order = await Order.findById(req.params.id).populate('deliveryPartnerId', 'name phone profilePicture deliveryInfo');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (order.status !== 'delivered') {
      return res.status(400).json({ success: false, message: 'You can rate only delivered orders' });
    }

    if (order.ratings?.ratedAt) {
      return res.status(400).json({ success: false, message: 'You have already rated this order' });
    }

    const clamp = (val) => {
      if (val === null || val === undefined || val === '') return null;
      const num = Number(val);
      if (Number.isNaN(num)) return null;
      return Math.max(0, Math.min(5, num));
    };

    const food = clamp(foodRating);
    const delivery = clamp(deliveryRating);

    if (food === null && delivery === null) {
      return res.status(400).json({ success: false, message: 'Please provide at least one rating' });
    }

    order.ratings = {
      food,
      delivery,
      comment: comment ? String(comment).trim() : '',
      ratedAt: new Date(),
    };
    await order.save();

    // Update delivery partner rating
    if (order.deliveryPartnerId && delivery !== null) {
      const driver = await User.findById(order.deliveryPartnerId._id);
      if (driver) {
        driver.deliveryInfo = driver.deliveryInfo || {};
        const currentTotal = driver.deliveryInfo.ratingTotal || 0;
        const currentCount = driver.deliveryInfo.ratingCount || 0;
        const newTotal = currentTotal + delivery;
        const newCount = currentCount + 1;
        driver.deliveryInfo.ratingTotal = newTotal;
        driver.deliveryInfo.ratingCount = newCount;
        driver.deliveryInfo.rating = Number((newTotal / newCount).toFixed(1));
        await driver.save();
      }
    }

    // Update restaurant average rating based on food rating
    if (food !== null) {
      // Calculate average rating for restaurant from all orders
      const restaurantOrders = await Order.find({
        vendorId: order.vendorId,
        'ratings.food': { $exists: true, $ne: null },
      });
      
      if (restaurantOrders.length > 0) {
        const totalFoodRating = restaurantOrders.reduce((sum, o) => sum + (o.ratings?.food || 0), 0);
        const avgFoodRating = Number((totalFoodRating / restaurantOrders.length).toFixed(1));
        
        const vendor = await User.findById(order.vendorId);
        if (vendor) {
          vendor.vendorInfo = vendor.vendorInfo || {};
          vendor.vendorInfo.rating = avgFoodRating;
          vendor.vendorInfo.ratingCount = restaurantOrders.length;
          await vendor.save();
        }
      }

      // Update menu item average ratings
      for (const orderItem of order.items) {
        const menuItemOrders = await Order.find({
          'items.menuItemId': orderItem.menuItemId,
          'ratings.food': { $exists: true, $ne: null },
        });
        
        if (menuItemOrders.length > 0) {
          // Calculate average rating for this specific menu item
          let totalItemRating = 0;
          let itemRatingCount = 0;
          
          for (const ord of menuItemOrders) {
            if (ord.ratings?.food) {
              totalItemRating += ord.ratings.food;
              itemRatingCount++;
            }
          }
          
          if (itemRatingCount > 0) {
            const avgItemRating = Number((totalItemRating / itemRatingCount).toFixed(1));
            await MenuItem.findByIdAndUpdate(orderItem.menuItemId, {
              rating: avgItemRating,
              ratingCount: itemRatingCount,
            });
          }
        }
      }
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirm payment
// @route   POST /api/orders/:id/confirm-payment
// @access  Private (User)
exports.confirmPayment = async (req, res, next) => {
  try {
    const { paymentReference } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (order.paymentStatus === 'paid') {
      return res.json({
        success: true,
        data: order,
      });
    }

    order.paymentStatus = 'paid';
    if (paymentReference) {
      order.paymentDetails = {
        ...(order.paymentDetails || {}),
        paymentReference,
      };
    }
    await order.save();

    const user = await User.findById(req.user.id);
    if (user) {
      user.loyaltyPoints += Math.floor(order.totalPrice);
      await user.save();
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send arrival notification to customer
// @route   POST /api/orders/:id/arrived-notification
// @access  Private (Delivery Partner)
exports.sendArrivalNotification = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (req.user.role !== 'delivery_partner' || order.deliveryPartnerId?.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit(`orderArrived:${order.userId}`, {
        orderId: order._id,
        message: 'Your order has arrived!',
      });
    }

    res.json({
      success: true,
      message: 'Arrival notification sent',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request order cancellation
// @route   POST /api/orders/:id/cancel-request
// @access  Private (User)
exports.requestCancellation = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    // Check if order can be cancelled
    if (order.status === 'delivered' || order.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a delivered or already cancelled order',
      });
    }

    if (order.cancellationRequest?.requested) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation request already submitted',
      });
    }

    if (!reason || reason.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation reason is required',
      });
    }

    order.cancellationRequest = {
      requested: true,
      reason: reason.trim(),
      requestedAt: new Date(),
    };
    order.cancellationResponse = {
      status: 'pending',
      reason: '',
      respondedAt: null,
    };
    await order.save();

    // Emit socket event to vendor
    const io = req.app.get('io');
    if (io) {
      io.emit(`cancellationRequest:${order.vendorId}`, {
        orderId: order._id,
        userId: order.userId,
        reason: order.cancellationRequest.reason,
        requestedAt: order.cancellationRequest.requestedAt,
      });
    }

    res.json({
      success: true,
      message: 'Cancellation request submitted',
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

