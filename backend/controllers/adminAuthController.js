const User = require('../models/User');
const OTP = require('../models/OTP');
const { validationResult } = require('express-validator');
const { sendPasswordResetOTP, generateOTP } = require('../utils/emailService');

// ============================================
// ADMIN PASSWORD RESET (OTP ONLY)
// ============================================

// @desc    Send password reset OTP to admin
// @route   POST /api/admin/forgot-password-otp
// @access  Public
exports.forgotPasswordOTP = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    // Don't reveal if user exists for security
    if (!user) {
      return res.json({
        success: true,
        message: 'If the email exists and is an admin account, a password reset OTP has been sent',
      });
    }

    // Check if user is admin
    if (user.role !== 'admin') {
      return res.json({
        success: true,
        message: 'If the email exists and is an admin account, a password reset OTP has been sent',
      });
    }

    // Delete any existing reset OTPs for this email
    await OTP.deleteMany({ email: user.email, purpose: 'reset_password' });

    // Generate new OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Save OTP to database
    await OTP.create({
      email: user.email,
      otp,
      purpose: 'reset_password',
      expiresAt,
    });

    // Send email
    await sendPasswordResetOTP(user.email, user.name, otp);

    res.json({
      success: true,
      message: 'If the email exists and is an admin account, a password reset OTP has been sent',
      ...(process.env.NODE_ENV === 'development' && { otp }), // Include OTP in dev mode
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset admin password with OTP
// @route   POST /api/admin/reset-password-otp
// @access  Public
exports.resetPasswordOTP = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, OTP, and new password are required',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check if user is admin
    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'This endpoint is only for admin accounts',
      });
    }

    // Find and verify OTP
    const otpRecord = await OTP.findOne({
      email: user.email,
      purpose: 'reset_password',
      isUsed: false,
    }).select('+hashedOtp');

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP. Please request a new one.',
      });
    }

    const verification = await otpRecord.verifyOtp(otp);

    if (!verification.valid) {
      return res.status(400).json({ success: false, message: verification.message });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password reset successfully',
    });
  } catch (error) {
    next(error);
  }
};

