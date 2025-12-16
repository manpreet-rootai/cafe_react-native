const Reservation = require('../models/Reservation');
const { validationResult } = require('express-validator');

// @desc    Create reservation
// @route   POST /api/reservations
// @access  Private (Customer)
exports.createReservation = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { restaurantId, date, time, seats, specialNote } = req.body;

    if (!restaurantId) {
      return res.status(400).json({ success: false, message: 'Restaurant ID is required' });
    }

    // Check if date is in the future
    const reservationDate = new Date(date);
    if (reservationDate < new Date()) {
      return res.status(400).json({ success: false, message: 'Reservation date must be in the future' });
    }

    const seatCount = parseInt(seats, 10);

    const reservation = await Reservation.create({
      userId: req.user.id,
      restaurantId,
      date: reservationDate,
      time,
      seats: Number.isNaN(seatCount) ? 1 : seatCount,
      guests: Number.isNaN(seatCount) ? 1 : seatCount,
      specialNote: specialNote || '',
      specialRequests: specialNote || '',
      status: 'pending',
    });

    // Populate user and restaurant info
    await reservation.populate('userId', 'name email phone');
    await reservation.populate('restaurantId', 'name vendorInfo');

    // Emit Socket.IO event to restaurant
    const io = req.app.get('io');
    if (io) {
      io.to(`restaurant:${restaurantId}`).emit('reservation_status_update', {
        reservation: reservation.toObject(),
        type: 'new',
      });
    }

    res.status(201).json({
      success: true,
      data: reservation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all reservations
// @route   GET /api/reservations
// @access  Private
exports.getReservations = async (req, res, next) => {
  try {
    let query = {};

    if (req.user.role === 'customer') {
      query.userId = req.user.id;
    } else if (req.user.role === 'vendor') {
      query.restaurantId = req.user.id;
    }
    // Admin can see all reservations

    const reservations = await Reservation.find(query)
      .populate('userId', 'name email phone')
      .populate('restaurantId', 'name vendorInfo')
      .sort({ date: 1, time: 1 });

    res.json({
      success: true,
      count: reservations.length,
      data: reservations,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update reservation status
// @route   PATCH /api/reservations/:id/status
// @access  Private (Vendor/Admin)
exports.updateReservationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const reservation = await Reservation.findById(req.params.id)
      .populate('userId', 'name email phone')
      .populate('restaurantId', 'name vendorInfo');

    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    // Check if user has permission (vendor can only update their own reservations)
    if (req.user.role === 'vendor' && reservation.restaurantId?._id?.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const validStatuses = ['pending', 'confirmed', 'cancelled', 'completed', 'rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    reservation.status = status;
    await reservation.save();

    // Emit Socket.IO event to user
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${reservation.userId._id}`).emit('reservation_status_update', {
        reservation: reservation.toObject(),
        type: 'status_changed',
      });
    }

    res.json({
      success: true,
      data: reservation,
    });
  } catch (error) {
    next(error);
  }
};

