const Feedback = require('../models/Feedback');
const { validationResult } = require('express-validator');

// @desc    Create feedback
// @route   POST /api/feedback
// @access  Private (Customer)
exports.createFeedback = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { menuItemId, orderId, rating, comment, type } = req.body;

    const feedback = await Feedback.create({
      userId: req.user.id,
      menuItemId,
      orderId,
      rating,
      comment,
      type: type || 'general',
    });

    res.status(201).json({
      success: true,
      data: feedback,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all feedback
// @route   GET /api/feedback
// @access  Public/Private
exports.getFeedback = async (req, res, next) => {
  try {
    let query = {};

    if (req.user && req.user.role === 'customer') {
      query.userId = req.user.id;
    }

    if (req.query.menuItemId) {
      query.menuItemId = req.query.menuItemId;
    }

    const feedback = await Feedback.find(query)
      .populate('userId', 'name')
      .populate('menuItemId', 'name')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: feedback.length,
      data: feedback,
    });
  } catch (error) {
    next(error);
  }
};

