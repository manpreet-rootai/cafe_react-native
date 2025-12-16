const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true,
    index: true,
  },
  otp: {
    type: String,
    required: [true, 'OTP is required'],
    select: false, // Don't return OTP by default
  },
  hashedOtp: {
    type: String,
    required: true,
  },
  purpose: {
    type: String,
    enum: ['email_verification', 'reset_password'],
    required: [true, 'Purpose is required'],
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }, // Auto-delete expired documents
  },
  attempts: {
    type: Number,
    default: 0,
  },
  maxAttempts: {
    type: Number,
    default: 5,
  },
  isUsed: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Ensure hashedOtp exists before validation occurs
otpSchema.pre('validate', async function(next) {
  try {
    if (this.otp && !this.hashedOtp) {
      const salt = await bcrypt.genSalt(10);
      this.hashedOtp = await bcrypt.hash(this.otp, salt);
    }
    next();
  } catch (err) {
    next(err);
  }
});

// Hash/cleanup before saving (and remove plain OTP so it never persists)
otpSchema.pre('save', async function(next) {
  try {
    if (this.isModified('otp') && this.otp) {
      const salt = await bcrypt.genSalt(10);
      this.hashedOtp = await bcrypt.hash(this.otp, salt);
    }
    // Never persist the plain OTP
    this.otp = undefined;
    next();
  } catch (err) {
    next(err);
  }
});

// Method to verify OTP
otpSchema.methods.verifyOtp = async function(enteredOtp) {
  // Check if OTP is expired
  if (this.expiresAt < new Date()) {
    return { valid: false, message: 'OTP has expired' };
  }

  // Check if OTP is already used
  if (this.isUsed) {
    return { valid: false, message: 'OTP has already been used' };
  }

  // Check if max attempts exceeded
  if (this.attempts >= this.maxAttempts) {
    return { valid: false, message: 'Maximum verification attempts exceeded' };
  }

  // Increment attempts
  this.attempts += 1;
  await this.save();

  // Verify OTP
  const isMatch = await bcrypt.compare(enteredOtp, this.hashedOtp);

  if (isMatch) {
    this.isUsed = true;
    await this.save();
    return { valid: true, message: 'OTP verified successfully' };
  }

  return { valid: false, message: 'Invalid OTP' };
};

// Static method to find valid OTP
otpSchema.statics.findValidOtp = async function(email, purpose) {
  const otp = await this.findOne({
    email: email.toLowerCase(),
    purpose,
    expiresAt: { $gt: new Date() },
    isUsed: false,
  });

  // Check if attempts are within limit
  if (otp && otp.attempts < otp.maxAttempts) {
    return otp;
  }

  return null;
};

module.exports = mongoose.model('OTP', otpSchema);

