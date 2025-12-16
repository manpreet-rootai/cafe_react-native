const User = require('../models/User');
const Offer = require('../models/Offer');
const Order = require('../models/Order');
const PickupRequest = require('../models/PickupRequest');
const { getPublicUrl } = require('../middlewares/uploadMiddleware');

// @desc    Get all delivery partners (basic info)
// @route   GET /api/vendor/delivery-partners
// @access  Private (Vendor)
exports.getDeliveryPartners = async (req, res, next) => {
  try {
    const { onlyAvailable } = req.query;
    const query = {
      role: 'delivery_partner',
      isActive: true,
    };
    if (onlyAvailable === 'true') {
      query['deliveryInfo.isAvailable'] = true;
    }

    const partners = await User.find(query)
      .select('name phone deliveryInfo profilePicture')
      .sort({ 'deliveryInfo.lastOnline': -1, name: 1 });

    res.json({
      success: true,
      count: partners.length,
      data: partners.map((partner) => ({
        _id: partner._id,
        name: partner.name,
        phone: partner.phone,
        vehicleType: partner.deliveryInfo?.vehicleType,
        vehicleNumber: partner.deliveryInfo?.vehicleNumber,
        isAvailable: partner.deliveryInfo?.isAvailable,
        lastOnline: partner.deliveryInfo?.lastOnline,
        profileImage: partner.deliveryInfo?.profileImage || partner.profilePicture,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get vendor profile
// @route   GET /api/vendor/profile
// @access  Private (Vendor)
exports.getVendorProfile = async (req, res, next) => {
  try {
    const vendor = await User.findById(req.user.id).select('-password');
    res.json({ success: true, data: vendor });
  } catch (error) {
    next(error);
  }
};

// @desc    Update vendor profile (restaurant name, location, open/close)
// @route   PATCH /api/vendor/profile
// @access  Private (Vendor)
exports.updateVendorProfile = async (req, res, next) => {
  try {
    const { cafeName, location, latitude, longitude, isOpen, priceForOne, averageDeliveryTime } = req.body;
    const updateData = {};

    if (cafeName !== undefined) {
      updateData['vendorInfo.cafeName'] = cafeName;
    }
    if (location !== undefined) {
      updateData['vendorInfo.location'] = location;
    }
    if (latitude !== undefined) {
      updateData['vendorInfo.latitude'] = latitude;
    }
    if (longitude !== undefined) {
      updateData['vendorInfo.longitude'] = longitude;
    }
    if (isOpen !== undefined) {
      updateData['vendorInfo.isOpen'] = isOpen;
    }
    if (req.body.cuisines !== undefined) {
      const cuisines = Array.isArray(req.body.cuisines)
        ? req.body.cuisines
        : req.body.cuisines
            .split(',')
            .map((cuisine) => cuisine.trim())
            .filter(Boolean);
      updateData['vendorInfo.cuisines'] = cuisines;
    }
    if (priceForOne !== undefined) {
      const parsedPrice = parseFloat(priceForOne);
      updateData['vendorInfo.priceForOne'] = Number.isNaN(parsedPrice) ? null : parsedPrice;
    }
    if (averageDeliveryTime !== undefined) {
      updateData['vendorInfo.averageDeliveryTime'] = averageDeliveryTime;
    }

    const restaurantImageFile = req.files?.restaurantImage?.[0];

    if (restaurantImageFile) {
      updateData['vendorInfo.restaurantImage'] = getPublicUrl(req, restaurantImageFile);
    }

    // Profile picture removed from restaurant profile - only vendor personal profile picture is allowed

    const vendor = await User.findByIdAndUpdate(req.user.id, { $set: updateData }, { new: true }).select('-password');

    // Emit socket event for restaurant status change
    const io = req.app.get('io');
    if (io) {
      if (isOpen !== undefined) {
        io.emit('restaurantStatusChange', {
          vendorId: vendor._id,
          cafeName: vendor.vendorInfo?.cafeName,
          isOpen: vendor.vendorInfo?.isOpen,
        });
      }
      if (restaurantImageFile) {
        io.emit('restaurantUpdated', {
          vendorId: vendor._id,
          restaurantImage: vendor.vendorInfo?.restaurantImage,
        });
      }
    }

    res.json({ success: true, data: vendor });
  } catch (error) {
    next(error);
  }
};

// @desc    Get vendor offers
// @route   GET /api/vendor/offers
// @access  Private (Vendor)
exports.getVendorOffers = async (req, res, next) => {
  try {
    const offers = await Offer.find({ vendorId: req.user.id }).sort({ createdAt: -1 });
    res.json({ success: true, data: offers });
  } catch (error) {
    next(error);
  }
};

// @desc    Create vendor offer
// @route   POST /api/vendor/offers
// @access  Private (Vendor)
exports.createVendorOffer = async (req, res, next) => {
  try {
    const offerData = { ...req.body, vendorId: req.user.id };
    const offer = await Offer.create(offerData);
    res.json({ success: true, data: offer });
  } catch (error) {
    next(error);
  }
};

// @desc    Update vendor offer
// @route   PUT /api/vendor/offers/:id
// @access  Private (Vendor)
exports.updateVendorOffer = async (req, res, next) => {
  try {
    const offer = await Offer.findById(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Offer not found' });
    }
    if (offer.vendorId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    const updatedOffer = await Offer.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: updatedOffer });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete vendor offer
// @route   DELETE /api/vendor/offers/:id
// @access  Private (Vendor)
exports.deleteVendorOffer = async (req, res, next) => {
  try {
    const offer = await Offer.findById(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Offer not found' });
    }
    if (offer.vendorId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    await offer.deleteOne();
    res.json({ success: true, message: 'Offer deleted' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get nearby delivery partners
// @route   GET /api/vendor/nearby-delivery-partners
// @access  Private (Vendor)
exports.getNearbyDeliveryPartners = async (req, res, next) => {
  try {
    let { latitude, longitude, radius = 10 } = req.query; // radius in km

    if (!latitude || !longitude) {
      const vendor = await User.findById(req.user.id);
      if (!vendor?.vendorInfo?.latitude || !vendor?.vendorInfo?.longitude) {
        return res.status(400).json({
          success: false,
          message: 'Please provide latitude and longitude or set your restaurant location',
        });
      }
      // Use vendor location if not provided
      latitude = vendor.vendorInfo.latitude;
      longitude = vendor.vendorInfo.longitude;
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    const radiusKm = parseFloat(radius);

    // Find delivery partners within radius (simple distance calculation)
    const deliveryPartners = await User.find({
      role: 'delivery_partner',
      isActive: true,
      'deliveryInfo.currentLatitude': { $exists: true, $ne: null },
      'deliveryInfo.currentLongitude': { $exists: true, $ne: null },
    });

    const nearbyPartners = deliveryPartners
      .map((partner) => {
        const partnerLat = partner.deliveryInfo?.currentLatitude;
        const partnerLng = partner.deliveryInfo?.currentLongitude;
        if (!partnerLat || !partnerLng) return null;

        // Haversine formula for distance calculation
        const R = 6371; // Earth radius in km
        const dLat = ((partnerLat - lat) * Math.PI) / 180;
        const dLng = ((partnerLng - lng) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((lat * Math.PI) / 180) *
            Math.cos((partnerLat * Math.PI) / 180) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;

        if (distance <= radiusKm) {
          return {
            _id: partner._id,
            name: partner.name,
            phone: partner.phone,
            vehicleType: partner.deliveryInfo?.vehicleType,
            vehicleNumber: partner.deliveryInfo?.vehicleNumber,
            distance: distance.toFixed(2),
            isAvailable: partner.deliveryInfo?.isAvailable,
            lastOnline: partner.deliveryInfo?.lastOnline,
            profileImage: partner.deliveryInfo?.profileImage || partner.profilePicture,
            location: {
              latitude: partnerLat,
              longitude: partnerLng,
            },
          };
        }
        return null;
      })
      .filter((p) => p !== null)
      .sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));

    res.json({ success: true, data: nearbyPartners });
  } catch (error) {
    next(error);
  }
};

// @desc    Send pickup request to delivery partner
// @route   POST /api/vendor/pickup-requests
// @access  Private (Vendor)
exports.sendPickupRequest = async (req, res, next) => {
  try {
    const { orderId, deliveryPartnerId, message } = req.body;

    const order = await Order.findById(orderId);
    if (!order || order.vendorId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Order not found or unauthorized' });
    }

    const vendor = await User.findById(req.user.id);
    const deliveryPartner = await User.findById(deliveryPartnerId);

    if (!deliveryPartner || deliveryPartner.role !== 'delivery_partner' || !deliveryPartner.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or inactive delivery partner',
      });
    }
    const requestData = {
      orderId,
      vendorId: req.user.id,
      deliveryPartnerId,
      message,
      vendorLocation: {
        latitude: vendor.vendorInfo?.latitude,
        longitude: vendor.vendorInfo?.longitude,
        address: vendor.vendorInfo?.location,
      },
    };

    const pickupRequest = await PickupRequest.create(requestData);

    // Emit socket event to delivery partner
    const io = req.app.get('io');
    if (io) {
      io.emit(`pickupRequest:${deliveryPartnerId}`, {
        requestId: pickupRequest._id,
        orderId,
        vendorId: req.user.id,
        vendorName: vendor.name,
        cafeName: vendor.vendorInfo?.cafeName,
        message,
      });
    }

    res.json({ success: true, data: pickupRequest });
  } catch (error) {
    next(error);
  }
};

// @desc    Get vendor pickup requests
// @route   GET /api/vendor/pickup-requests
// @access  Private (Vendor)
exports.getVendorPickupRequests = async (req, res, next) => {
  try {
    const requests = await PickupRequest.find({ vendorId: req.user.id })
      .populate('orderId deliveryPartnerId')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: requests });
  } catch (error) {
    next(error);
  }
};

// @desc    Accept or reject order
// @route   PATCH /api/vendor/orders/:id/status
// @access  Private (Vendor)
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order || order.vendorId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Order not found or unauthorized' });
    }

    if (status === 'cancelled' && order.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Can only cancel pending orders' });
    }

    order.status = status;
    await order.save();

    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to(`order:${order._id}`).emit('orderStatusUpdate', {
        orderId: order._id,
        status: order.status,
      });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

// @desc    Respond to cancellation request (accept or reject)
// @route   PATCH /api/vendor/orders/:id/cancel-response
// @access  Private (Vendor)
exports.respondToCancellation = async (req, res, next) => {
  try {
    const { action, reason } = req.body; // action: 'accept' or 'reject'
    const order = await Order.findById(req.params.id);

    if (!order || order.vendorId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Order not found or unauthorized' });
    }

    if (!order.cancellationRequest?.requested) {
      return res.status(400).json({
        success: false,
        message: 'No cancellation request found for this order',
      });
    }

    if (order.cancellationResponse?.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Cancellation request has already been responded to',
      });
    }

    if (action !== 'accept' && action !== 'reject') {
      return res.status(400).json({
        success: false,
        message: 'Action must be either "accept" or "reject"',
      });
    }

    if (action === 'reject' && (!reason || reason.trim().length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Reason is required when rejecting cancellation request',
      });
    }

    order.cancellationResponse = {
      status: action === 'accept' ? 'accepted' : 'rejected',
      reason: action === 'reject' ? reason.trim() : '',
      respondedAt: new Date(),
    };

    if (action === 'accept') {
      order.status = 'cancelled';
      if (order.paymentStatus === 'paid') {
        order.paymentStatus = 'refunded';
      }
    }

    await order.save();

    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.emit(`cancellationResponse:${order.userId}`, {
        orderId: order._id,
        action: action,
        reason: order.cancellationResponse.reason,
        respondedAt: order.cancellationResponse.respondedAt,
      });
    }

    res.json({
      success: true,
      message: `Cancellation request ${action}ed`,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get vendor dashboard stats
// @route   GET /api/vendor/dashboard
// @access  Private (Vendor)
exports.getVendorDashboard = async (req, res, next) => {
  try {
    const orders = await Order.find({ vendorId: req.user.id });
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayOrders = orders.filter((order) => new Date(order.createdAt) >= today);
    const todayRevenue = todayOrders
      .filter((order) => order.paymentStatus === 'paid')
      .reduce((sum, order) => sum + order.totalPrice, 0);

    const pendingOrders = orders.filter((order) => order.status === 'pending').length;
    const preparingOrders = orders.filter((order) => order.status === 'preparing').length;

    res.json({
      success: true,
      data: {
        todayOrders: todayOrders.length,
        todayRevenue,
        pendingOrders,
        preparingOrders,
        totalOrders: orders.length,
        receivedOrders: orders.filter((order) => order.status === 'pending').slice(0, 5),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout vendor (mark offline and emit status)
// @route   POST /api/vendor/logout
// @access  Private (Vendor)
exports.logoutVendor = async (req, res, next) => {
  try {
    // Don't change isOpen status on logout - only update lastOfflineAt
    const update = await User.findByIdAndUpdate(
      req.user.id,
      {
        $currentDate: {
          'vendorInfo.lastOfflineAt': true,
        },
      },
      { new: true }
    ).select('_id vendorInfo.isOpen vendorInfo.cafeName');

    // Note: We don't emit restaurantStatusChange on logout
    // Restaurant status should only change when vendor explicitly opens/closes

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};

