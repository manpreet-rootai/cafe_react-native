const User = require('../models/User');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Reservation = require('../models/Reservation');
const Offer = require('../models/Offer');
const { validationResult } = require('express-validator');
const loginEvents = require('../utils/loginEvents');

// @desc    Get dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private (Admin)
exports.getDashboard = async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments({ role: 'customer' });
    const totalVendors = await User.countDocuments({ role: 'vendor' });
    const totalDelivery = await User.countDocuments({ role: 'delivery_partner' });
    const totalOrders = await Order.countDocuments();
    const totalMenuItems = await MenuItem.countDocuments();

    // Calculate revenue
    const orders = await Order.find({ paymentStatus: 'paid' });
    const totalRevenue = orders.reduce((sum, order) => sum + order.totalPrice, 0);

    // Recent orders
    const recentOrders = await Order.find()
      .populate('userId', 'name email')
      .populate('vendorId', 'name')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalVendors,
          totalDelivery,
          totalOrders,
          totalMenuItems,
          totalRevenue,
        },
        recentOrders,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private (Admin)
exports.getUsers = async (req, res, next) => {
  try {
    const { role } = req.query;
    const query = {};

    if (role) {
      query.role = role;
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 });

    res.json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single user (Admin only) with live order count
// @route   GET /api/admin/users/:id
// @access  Private (Admin)
exports.getUser = async (req, res, next) => {
  try {
    const userId = req.params.id;
    const user = await User.findById(userId).select('-password').populate('createdBy', 'name email');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const orderCount = await Order.countDocuments({ userId: user._id });

    // Return user along with live orderCount
    const userObj = user.toObject();
    userObj.orderCount = orderCount;

    res.json({ success: true, data: userObj });
  } catch (error) {
    next(error);
  }
};

// @desc    Create vendor account (Admin only)
// @route   POST /api/admin/create-vendor
// @access  Private (Admin)
exports.createVendor = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const {
      name,
      email,
      password,
      phone,
      cafeName,
      location,
      latitude,
      longitude,
      cuisines,
      priceForOne,
      isActive = true,
    } = req.body;

    // Check if user already exists
    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'User with this email already exists' });
    }

    // Create vendor account
    const vendor = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role: 'vendor',
      phone,
      isActive,
      isEmailVerified: true, // Auto-verify vendors created by admin
      createdBy: req.user.id,
      vendorInfo: {
        cafeName,
        location,
        latitude: latitude ? parseFloat(latitude) : undefined,
        longitude: longitude ? parseFloat(longitude) : undefined,
        cuisines: Array.isArray(cuisines) ? cuisines : cuisines ? [cuisines] : [],
        priceForOne: priceForOne ? parseFloat(priceForOne) : undefined,
        isOpen: false,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Vendor account created successfully',
      data: {
        id: vendor._id,
        name: vendor.name,
        email: vendor.email,
        phone: vendor.phone,
        role: vendor.role,
        isActive: vendor.isActive,
        vendorInfo: vendor.vendorInfo,
        createdBy: vendor.createdBy,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update vendor account (Admin only)
// @route   PATCH /api/admin/vendors/:id
// @access  Private (Admin)
exports.updateVendor = async (req, res, next) => {
  try {
    const vendor = await User.findById(req.params.id);

    if (!vendor || vendor.role !== 'vendor') {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    const {
      name,
      email,
      phone,
      isActive,
      cafeName,
      location,
      latitude,
      longitude,
      cuisines,
      priceForOne,
      isOpen,
    } = req.body;

    // Update basic info
    if (name) vendor.name = name;
    if (phone) vendor.phone = phone;
    if (isActive !== undefined) vendor.isActive = isActive;

    // Update email if provided and not already taken
    if (email && email.toLowerCase() !== vendor.email) {
      const emailExists = await User.findOne({ email: email.toLowerCase(), _id: { $ne: vendor._id } });
      if (emailExists) {
        return res.status(400).json({ success: false, message: 'Email already in use' });
      }
      vendor.email = email.toLowerCase();
    }

    // Update vendor info
    if (cafeName !== undefined) vendor.vendorInfo.cafeName = cafeName;
    if (location !== undefined) vendor.vendorInfo.location = location;
    if (latitude !== undefined) vendor.vendorInfo.latitude = parseFloat(latitude);
    if (longitude !== undefined) vendor.vendorInfo.longitude = parseFloat(longitude);
    if (cuisines !== undefined) {
      vendor.vendorInfo.cuisines = Array.isArray(cuisines) ? cuisines : [cuisines];
    }
    if (priceForOne !== undefined) vendor.vendorInfo.priceForOne = parseFloat(priceForOne);
    if (isOpen !== undefined) vendor.vendorInfo.isOpen = isOpen;

    await vendor.save();

    res.json({
      success: true,
      message: 'Vendor updated successfully',
      data: {
        id: vendor._id,
        name: vendor.name,
        email: vendor.email,
        phone: vendor.phone,
        isActive: vendor.isActive,
        vendorInfo: vendor.vendorInfo,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset vendor password (Admin only)
// @route   POST /api/admin/vendors/:id/reset-password
// @access  Private (Admin)
exports.resetVendorPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    const vendor = await User.findById(req.params.id);

    if (!vendor || vendor.role !== 'vendor') {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    vendor.password = newPassword;
    await vendor.save();

    res.json({
      success: true,
      message: 'Vendor password reset successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Permanently delete vendor (Admin only)
// @route   DELETE /api/admin/vendors/:id
// @access  Private (Admin)
exports.deleteVendor = async (req, res, next) => {
  try {
    const vendor = await User.findById(req.params.id);

    if (!vendor || vendor.role !== 'vendor') {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    // Remove menu items created by vendor
    await MenuItem.deleteMany({ vendorId: vendor._id });

    // Remove reservations for this vendor's restaurant
    await Reservation.deleteMany({ restaurantId: vendor._id });

    // Keep order history but nullify vendor reference
    await Order.updateMany(
      { vendorId: vendor._id },
      {
        $set: {
          vendorId: null,
          vendorDeleted: true,
        },
      }
    );

    await User.deleteOne({ _id: vendor._id });

    res.json({
      success: true,
      message: 'Vendor deleted permanently',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all vendors (Admin only)
// @route   GET /api/admin/vendors
// @access  Private (Admin)
exports.getVendors = async (req, res, next) => {
  try {
    const vendors = await User.find({ role: 'vendor' })
      .select('-password')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: vendors.length,
      data: vendors,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single vendor (Admin only)
// @route   GET /api/admin/vendors/:id
// @access  Private (Admin)
exports.getVendor = async (req, res, next) => {
  try {
    const vendor = await User.findById(req.params.id)
      .select('-password')
      .populate('createdBy', 'name email');

    if (!vendor || vendor.role !== 'vendor') {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    res.json({
      success: true,
      data: vendor,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user status
// @route   PATCH /api/admin/users/:id/status
// @access  Private (Admin)
exports.updateUserStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.isActive = isActive;
    await user.save();

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create offer
// @route   POST /api/admin/offers
// @access  Private (Admin)
exports.createOffer = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { title, description, discountType, discountValue, code, validFrom, validUntil, minOrderAmount } = req.body;

    const offer = await Offer.create({
      title,
      description,
      discountType,
      discountValue,
      code,
      validFrom: new Date(validFrom),
      validUntil: new Date(validUntil),
      minOrderAmount: minOrderAmount || 0,
    });

    res.status(201).json({
      success: true,
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all offers
// @route   GET /api/admin/offers
// @access  Private (Admin)
exports.getOffers = async (req, res, next) => {
  try {
    const offers = await Offer.find().sort({ createdAt: -1 });

    res.json({
      success: true,
      count: offers.length,
      data: offers,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get analytics
// @route   GET /api/admin/analytics
// @access  Private (Admin)
exports.getAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    let dateQuery = {};
    if (startDate && endDate) {
      dateQuery.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    // Order analytics
    const orders = await Order.find({ ...dateQuery, paymentStatus: 'paid' });
    const revenue = orders.reduce((sum, order) => sum + order.totalPrice, 0);
    const orderCount = orders.length;

    // Orders by status
    const ordersByStatus = await Order.aggregate([
      { $match: dateQuery },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    // Revenue by vendor
    const revenueByVendor = await Order.aggregate([
      { $match: { ...dateQuery, paymentStatus: 'paid' } },
      {
        $group: {
          _id: '$vendorId',
          totalRevenue: { $sum: '$totalPrice' },
          orderCount: { $sum: 1 },
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 10 },
    ]);

    res.json({
      success: true,
      data: {
        revenue,
        orderCount,
        ordersByStatus,
        revenueByVendor,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================
// REAL-TIME LOGIN MONITORING
// ============================

// @desc    Stream login events (SSE)
// @route   GET /api/admin/login-stream
// @access  Private (Admin)
exports.streamLogins = async (req, res, next) => {
  try {
    loginEvents.subscribe(req, res);
  } catch (error) {
    next(error);
  }
};

// @desc    Get recent login events
// @route   GET /api/admin/recent-logins
// @access  Private (Admin)
exports.getRecentLogins = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit || '50', 10);
    const data = loginEvents.getRecentLogins(limit);
    res.json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

