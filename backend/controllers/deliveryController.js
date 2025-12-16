const User = require('../models/User');
const Order = require('../models/Order');
const PickupRequest = require('../models/PickupRequest');
const DeliveryLocation = require('../models/DeliveryLocation');
const directionsService = require('../utils/directionsService');
const { getPublicUrl } = require('../middlewares/uploadMiddleware');

// @desc    Get delivery partner profile
// @route   GET /api/delivery/profile
// @access  Private (Delivery Partner)
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

// @desc    Update delivery partner profile & vehicle info
// @route   PATCH /api/delivery/profile
// @access  Private (Delivery Partner)
exports.updateProfile = async (req, res, next) => {
  try {
    const {
      phone,
      vehicleType,
      vehicleNumber,
      licenseNumber,
      serviceRadius,
      bio,
      isAvailable,
    } = req.body;

    const updateData = {};

    if (phone !== undefined) updateData.phone = phone;
    if (vehicleType !== undefined) updateData['deliveryInfo.vehicleType'] = vehicleType;
    if (vehicleNumber !== undefined) updateData['deliveryInfo.vehicleNumber'] = vehicleNumber;
    if (licenseNumber !== undefined) updateData['deliveryInfo.licenseNumber'] = licenseNumber;
    if (bio !== undefined) updateData['deliveryInfo.bio'] = bio;
    if (serviceRadius !== undefined) {
      const radius = parseFloat(serviceRadius);
      updateData['deliveryInfo.serviceRadius'] = Number.isNaN(radius) ? 5 : radius;
    }
    if (isAvailable !== undefined) {
      updateData['deliveryInfo.isAvailable'] = isAvailable === 'true' || isAvailable === true;
      updateData['deliveryInfo.lastOnline'] = new Date();
    }

    if (req.file) {
      const imageUrl = getPublicUrl(req, req.file);
      updateData['deliveryInfo.profileImage'] = imageUrl;
    }

    const user = await User.findByIdAndUpdate(req.user.id, { $set: updateData }, { new: true }).select(
      '-password'
    );

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

// @desc    Get pickup requests for delivery partner
// @route   GET /api/delivery/pickup-requests
// @access  Private (Delivery Partner)
exports.getPickupRequests = async (req, res, next) => {
  try {
    const requests = await PickupRequest.find({ deliveryPartnerId: req.user.id })
      .populate('orderId vendorId')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: requests });
  } catch (error) {
    next(error);
  }
};

// @desc    Respond to pickup request (accept or reject)
// @route   PATCH /api/delivery/pickup-requests/:id/respond
// @access  Private (Delivery Partner)
exports.respondToPickupRequest = async (req, res, next) => {
  try {
    const { action } = req.body; // 'accept' or 'reject'
    const request = await PickupRequest.findById(req.params.id);

    if (!request || request.deliveryPartnerId.toString() !== req.user.id) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    if (action === 'accept') {
      request.status = 'accepted';
      const order = await Order.findById(request.orderId);
      if (order) {
        order.deliveryPartnerId = req.user.id;
        order.status = 'out_for_delivery';
        await order.save();
      }
    } else {
      request.status = 'rejected';
    }

    await request.save();
    res.json({ success: true, data: request });
  } catch (error) {
    next(error);
  }
};

// @desc    Get assigned orders for delivery partner
// @route   GET /api/delivery/orders
// @access  Private (Delivery Partner)
exports.getAssignedOrders = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = { deliveryPartnerId: req.user.id };
    if (status) {
      query.status = status;
    }

    const orders = await Order.find(query)
      .populate('vendorId', 'name vendorInfo')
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

// @desc    Update current location / availability of delivery partner
// @route   POST /api/delivery/location
// @access  Private (Delivery Partner)
exports.updateLocation = async (req, res, next) => {
  try {
    const { latitude, longitude, isAvailable } = req.body;

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required',
      });
    }

    const updateData = {
      'deliveryInfo.currentLatitude': parseFloat(latitude),
      'deliveryInfo.currentLongitude': parseFloat(longitude),
      'deliveryInfo.lastOnline': new Date(),
    };

    if (isAvailable !== undefined) {
      updateData['deliveryInfo.isAvailable'] = isAvailable === 'true' || isAvailable === true;
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updateData },
      { new: true }
    ).select('deliveryInfo name phone');

    const io = req.app.get('io');
    if (io) {
      io.emit('deliveryLocationUpdated', {
        deliveryPartnerId: req.user.id,
        location: {
          latitude: user.deliveryInfo?.currentLatitude,
          longitude: user.deliveryInfo?.currentLongitude,
        },
        isAvailable: user.deliveryInfo?.isAvailable,
        lastOnline: user.deliveryInfo?.lastOnline,
      });
    }

    res.json({
      success: true,
      message: 'Location updated',
      data: user.deliveryInfo,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update delivery partner location for specific order (real-time tracking)
// @route   POST /api/delivery/update-location
// @access  Private (Delivery Partner)
exports.updateOrderLocation = async (req, res, next) => {
  try {
    const { orderId, partnerId, latitude, longitude } = req.body;

    // Validate required fields
    if (!orderId || !partnerId || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        message: 'orderId, partnerId, latitude, and longitude are required',
      });
    }

    // Validate coordinates
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude must be numbers',
      });
    }

    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return res.status(400).json({
        success: false,
        message: 'Invalid coordinates',
      });
    }

    // Verify the partnerId matches the authenticated user
    if (partnerId.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: partnerId does not match authenticated user',
      });
    }

    // Verify order exists and is assigned to this partner
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    if (order.deliveryPartnerId?.toString() !== partnerId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Order is not assigned to this delivery partner',
      });
    }

    // Update partner's current location
    const updateData = {
      'deliveryInfo.currentLatitude': parseFloat(latitude),
      'deliveryInfo.currentLongitude': parseFloat(longitude),
      'deliveryInfo.lastOnline': new Date(),
    };

    const user = await User.findByIdAndUpdate(req.user.id, { $set: updateData }, { new: true }).select(
      'deliveryInfo name phone'
    );

    // Emit WebSocket event for real-time updates
    const io = req.app.get('io');
    if (io) {
      // Emit to order room for all participants
      io.to(`order:${orderId}`).emit('partner_location_update', {
        orderId,
        partnerId,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        timestamp: new Date(),
      });

      // Also emit updateDriverLocation for backward compatibility
      io.to(`order:${orderId}`).emit('updateDriverLocation', {
        driverId: partnerId,
        orderId,
        location: {
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          heading: 0,
          speed: 0,
        },
        timestamp: new Date(),
      });
    }

    res.json({
      success: true,
      message: 'Location updated successfully',
      data: {
        orderId,
        partnerId,
        location: {
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
        },
      },
    });
    // Persist history entry for this update (non-blocking)
    try {
      await DeliveryLocation.create({
        orderId,
        deliveryPartnerId: partnerId,
        location: { latitude: parseFloat(latitude), longitude: parseFloat(longitude), heading: 0, speed: 0 },
        timestamp: new Date(),
        orderStatus: order.status || 'out_for_delivery',
      });
    } catch (err) {
      console.warn('Failed to save DeliveryLocation (order update):', err.message);
    }

    // Optionally fetch Directions and emit orderRouteUpdated (avoid too frequent calls)
    try {
      const orderRecord = await Order.findById(orderId).select('deliveryLocation routeData');
      if (orderRecord && orderRecord.deliveryLocation?.latitude && orderRecord.deliveryLocation?.longitude) {
        const origin = { latitude: parseFloat(latitude), longitude: parseFloat(longitude) };
        const dest = { latitude: orderRecord.deliveryLocation.latitude, longitude: orderRecord.deliveryLocation.longitude };

        const MIN_REQ_INTERVAL_MS = 10000; // 10s between route requests
        const MOVE_THRESHOLD_METERS = 50;

        const lastUpdated = orderRecord.routeData?.lastUpdated ? new Date(orderRecord.routeData.lastUpdated).getTime() : 0;

        const timeSince = Date.now() - lastUpdated;

        // Calculate distance between origin and latest route origin (if available)
        const lastOrigin = orderRecord.routeData?.coordinates?.[0];
        let movedEnough = true;
        if (lastOrigin) {
          const toRad = (v) => (v * Math.PI) / 180;
          const R = 6371e3;
          const φ1 = toRad(lastOrigin.latitude);
          const φ2 = toRad(origin.latitude);
          const Δφ = toRad(origin.latitude - lastOrigin.latitude);
          const Δλ = toRad(origin.longitude - lastOrigin.longitude);
          const a = Math.sin(Δφ/2)*Math.sin(Δφ/2) + Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)*Math.sin(Δλ/2);
          const c = 2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          const distance = R * c; // meters
          movedEnough = distance >= MOVE_THRESHOLD_METERS;
        }

        if (movedEnough && timeSince >= MIN_REQ_INTERVAL_MS) {
          const routeData = await directionsService.getRouteDirections(origin, dest);
          // Only update and emit if we received a real route (polyline or multi-point coordinates)
          const isRealRoute = (routeData.polyline && routeData.polyline.length) ||
            (Array.isArray(routeData.coordinates) && routeData.coordinates.length > 2);

          if (isRealRoute) {
            await Order.findByIdAndUpdate(orderId, {
              $set: {
                'routeData.polyline': routeData.polyline || null,
                'routeData.coordinates': routeData.coordinates || [],
                'routeData.distance': routeData.distance || null,
                'routeData.duration': routeData.duration || null,
                'routeData.distanceValue': routeData.distanceValue || null,
                'routeData.durationValue': routeData.durationValue || null,
                'routeData.lastUpdated': new Date(),
              },
            });

            if (io) {
              io.to(`order:${orderId}`).emit('orderRouteUpdated', {
                polyline: routeData.polyline || null,
                coordinates: routeData.coordinates || [],
                duration: routeData.duration || null,
                distance: routeData.distance || null,
                driverLoc: origin,
              });
            }
          } else {
            // Do not overwrite existing route data with two-point fallback — emit only driver location and any warning
            if (io) {
              io.to(`order:${orderId}`).emit('orderRouteUpdated', {
                polyline: null,
                coordinates: [],
                duration: routeData.duration || null,
                distance: routeData.distance || null,
                driverLoc: origin,
                warning: routeData.warning || null,
              });
            }
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch or emit route on REST update:', err.message);
    }
  } catch (error) {
    console.error('Error updating order location:', error);
    next(error);
  }
};
