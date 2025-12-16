const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const OTP = require('../models/OTP');
const Token = require('../models/Token');
const { validationResult } = require('express-validator');
const {
  sendEmailVerificationOTP,
  sendPasswordResetOTP,
  sendPasswordResetLink,
  generateOTP,
} = require('../utils/emailService');
const { getPublicUrl } = require('../middlewares/uploadMiddleware');

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

// ============================================
// REGISTRATION & LOGIN
// ============================================

// @desc    Register user (Customer, Vendor, Delivery Partner)
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { name, email, password, role, phone } = req.body;

    // Normalize and validate role
    const validRoles = ['customer', 'delivery_partner']; // Removed 'vendor' - vendors can only be created by admin
    let normalizedRole = (role || 'customer').toLowerCase().trim();

    // Map common variations to valid roles
    const roleMapping = {
      'user': 'customer',
      'member': 'customer',
      'customer': 'customer',
      'client': 'customer',
      'staff': 'vendor',
      'employee': 'vendor',
      'vendor': 'vendor',
      'driver': 'delivery_partner',
      'courier': 'delivery_partner',
      'delivery': 'delivery_partner',
      'delivery_partner': 'delivery_partner',
    };

    if (roleMapping[normalizedRole]) {
      normalizedRole = roleMapping[normalizedRole];
    }

    // Prevent admin registration
    if (normalizedRole === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin registration is not allowed. Please contact system administrator.',
      });
    }

    // Block vendor registration - vendors can only be created by admin
    if (normalizedRole === 'vendor') {
      return res.status(403).json({
        success: false,
        message: 'Vendor registration is not allowed. Please contact the administrator to create a vendor account.',
      });
    }

    // Validate role is in allowed list
    if (!validRoles.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Allowed roles are: ${validRoles.join(', ')}`,
      });
    }

    // Check if user exists
    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    // Create user (email verification will be done via OTP)
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role: normalizedRole,
      phone,
      isEmailVerified: false,
    });

    // Generate and send OTP for email verification
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Save OTP to database (hashed)
    await OTP.create({
      email: user.email,
      otp,
      purpose: 'email_verification',
      expiresAt,
    });

    // Send verification email
    let emailSent = false;
    try {
      emailSent = await sendEmailVerificationOTP(user.email, user.name, otp);
    } catch (error) {
      console.error('Email service error (non-blocking):', error.message);
    }

    // In development mode, auto-verify if email service is not configured
    if (!emailSent && process.env.NODE_ENV === 'development') {
      user.isEmailVerified = true;
      await user.save();
      // Delete the OTP
      await OTP.deleteOne({ email: user.email, purpose: 'email_verification' });
    }

    res.status(201).json({
      success: true,
      message: emailSent
        ? 'Registration successful. Please check your email for verification OTP.'
        : process.env.NODE_ENV === 'development'
        ? 'Registration successful. Account auto-verified (development mode).'
        : 'Registration successful. Please verify your email to login.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
      },
      // Include OTP in development mode for testing
      ...(process.env.NODE_ENV === 'development' && !emailSent && { otp }),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    // Check for user
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check if user is verified (skip for admin and in development mode)
    if (!user.isEmailVerified && user.role !== 'admin' && process.env.NODE_ENV !== 'development') {
      return res.status(401).json({
        success: false,
        message: 'Please verify your email before logging in',
        requiresVerification: true,
      });
    }

    // Check if user is active
    if (!user.isActive) {
      // Special message for vendors
      if (user.role === 'vendor') {
        return res.status(401).json({ 
          success: false, 
          message: 'Your account is inactive. Please contact the administrator.' 
        });
      }
      return res.status(401).json({ success: false, message: 'Account is deactivated' });
    }

    // Check password
    if (!user.password) {
      console.error('User password is missing for:', user.email);
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      // Log for debugging (only in development)
      if (process.env.NODE_ENV === 'development') {
        console.log(`Login attempt failed for: ${email}, Role: ${user.role}`);
      }
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = generateToken(user._id);

    // Publish login event for real-time admin dashboards
    try {
      const { addLoginEvent } = require('../utils/loginEvents');
      addLoginEvent({
        userId: user._id,
        email: user.email,
        role: user.role,
      });
    } catch (e) {
      // non-blocking
    }

    res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        id: user._id, // Keep both for compatibility
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        address: user.address,
        location: user.location,
        latitude: user.latitude,
        longitude: user.longitude,
        profilePicture: user.profilePicture,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// EMAIL VERIFICATION
// ============================================

// @desc    Send email verification OTP
// @route   POST /api/auth/send-email-otp
// @access  Public
exports.sendEmailOTP = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'Email already verified' });
    }

    // Delete any existing OTPs for this email and purpose
    await OTP.deleteMany({ email: user.email, purpose: 'email_verification' });

    // Generate new OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Save OTP to database
    await OTP.create({
      email: user.email,
      otp,
      purpose: 'email_verification',
      expiresAt,
    });

    // Send email
    const emailSent = await sendEmailVerificationOTP(user.email, user.name, otp);

    if (!emailSent && process.env.NODE_ENV !== 'development') {
      return res.status(500).json({ success: false, message: 'Failed to send OTP email' });
    }

    res.json({
      success: true,
      message: 'OTP sent to your email',
      ...(process.env.NODE_ENV === 'development' && { otp }), // Include OTP in dev mode
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email with OTP
// @route   POST /api/auth/verify-email-otp
// @access  Public
exports.verifyEmailOTP = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'Email already verified' });
    }

    // Find valid OTP
    const otpRecord = await OTP.findValidOtp(user.email, 'email_verification');

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP. Please request a new one.',
      });
    }

    // Verify OTP
    const verification = await otpRecord.verifyOtp(otp);

    if (!verification.valid) {
      return res.status(400).json({ success: false, message: verification.message });
    }

    // Mark email as verified
    user.isEmailVerified = true;
    await user.save();

    res.json({
      success: true,
      message: 'Email verified successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PASSWORD RESET (OTP)
// ============================================

// @desc    Send password reset OTP
// @route   POST /api/auth/forgot-password-otp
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
        message: 'If the email exists, a password reset OTP has been sent',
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
      message: 'If the email exists, a password reset OTP has been sent',
      ...(process.env.NODE_ENV === 'development' && { otp }), // Include OTP in dev mode
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify reset OTP
// @route   POST /api/auth/verify-reset-otp
// @access  Public
exports.verifyResetOTP = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Find valid OTP
    const otpRecord = await OTP.findValidOtp(user.email, 'reset_password');

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP. Please request a new one.',
      });
    }

    // Verify OTP
    const verification = await otpRecord.verifyOtp(otp);

    if (!verification.valid) {
      return res.status(400).json({ success: false, message: verification.message });
    }

    res.json({
      success: true,
      message: 'OTP verified successfully. You can now reset your password.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password with OTP
// @route   POST /api/auth/reset-password-otp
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

// ============================================
// PASSWORD RESET (LINK)
// ============================================

// @desc    Send password reset link
// @route   POST /api/auth/forgot-password-link
// @access  Public
exports.forgotPasswordLink = async (req, res, next) => {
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
        message: 'If the email exists, a password reset link has been sent',
      });
    }

    // Delete any existing reset tokens for this user
    await Token.deleteMany({ userId: user._id, purpose: 'password_reset' });

    // Generate reset token
    const resetToken = Token.generateToken();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Save token to database
    await Token.create({
      userId: user._id,
      token: resetToken,
      purpose: 'password_reset',
      expiresAt,
    });

    // Send email
    await sendPasswordResetLink(user.email, user.name, resetToken);

    res.json({
      success: true,
      message: 'If the email exists, a password reset link has been sent',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get reset password page (verify token)
// @route   GET /api/auth/reset-password/:token
// @access  Public
exports.getResetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({ success: false, message: 'Token is required' });
    }

    // Find valid token
    const tokenRecord = await Token.findValidToken(token, 'password_reset');

    if (!tokenRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token',
      });
    }

    res.json({
      success: true,
      message: 'Token is valid',
      email: tokenRecord.userId.email,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password with link token
// @route   POST /api/auth/reset-password-link
// @access  Public
exports.resetPasswordLink = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Token and new password are required',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      });
    }

    // Find and verify token
    const tokenRecord = await Token.findValidToken(token, 'password_reset');

    if (!tokenRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token',
      });
    }

    const user = await User.findById(tokenRecord.userId._id).select('+password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Mark token as used
    tokenRecord.isUsed = true;
    await tokenRecord.save();

    res.json({
      success: true,
      message: 'Password reset successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// OTHER ENDPOINTS
// ============================================

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      user: {
        _id: user._id,
        id: user._id, // Keep both for compatibility
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || '',
        address: user.address || '',
        isEmailVerified: user.isEmailVerified,
        latitude: user.latitude || null,
        longitude: user.longitude || null,
        location: user.location || '',
        profilePicture: user.profilePicture || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile
// @route   PATCH /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phone, address, location, latitude, longitude } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (address !== undefined) updateData.address = address;
    if (location !== undefined) updateData.location = location;
    if (latitude !== undefined) updateData.latitude = parseFloat(latitude);
    if (longitude !== undefined) updateData.longitude = parseFloat(longitude);

    // Handle profile picture upload
    let profileImageUrl = null;
    if (req.file) {
      profileImageUrl = getPublicUrl(req, req.file);
      updateData.profilePicture = profileImageUrl;
      console.log(`📸 Profile picture uploaded: ${profileImageUrl}`);
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No data provided to update',
      });
    }

    console.log(`📝 Updating profile for user ${req.user.id}:`, updateData);

    // Email cannot be changed through profile update
    if (req.body.email) {
      return res.status(400).json({
        success: false,
        message: 'Email cannot be changed. Please contact support if needed.',
      });
    }

    // Use $set operator to ensure proper MongoDB updates
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updateData },
      {
        new: true,
        runValidators: true,
      }
    ).select('-password');

    if (!user) {
      console.error(`❌ User not found: ${req.user.id}`);
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    console.log(`✅ Profile updated successfully for user ${user._id}`);
    console.log(`   - Profile Picture: ${user.profilePicture || 'none'}`);
    console.log(`   - Address: ${user.address || 'none'}`);
    console.log(`   - Location: ${user.location || 'none'}`);

    const responsePayload = {
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        address: user.address,
        isEmailVerified: user.isEmailVerified,
        latitude: user.latitude,
        longitude: user.longitude,
        location: user.location,
        profilePicture: user.profilePicture,
      },
    };

    if (profileImageUrl) {
      const io = req.app.get('io');
      if (io) {
        io.emit('profileUpdated', {
          userId: user._id,
          role: user.role,
          profileImage: profileImageUrl,
        });
      }
    }

    res.json(responsePayload);
  } catch (error) {
    next(error);
  }
};

// @desc    Change password (authenticated user)
// @route   PATCH /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      });
    }

    const user = await User.findById(req.user.id).select('+password');

    // Check current password
    const isMatch = await user.matchPassword(currentPassword);

    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    next(error);
  }
};
