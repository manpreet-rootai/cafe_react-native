const mongoose = require('mongoose');
const crypto = require('crypto');

const tokenSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true,
  },
  token: {
    type: String,
    required: [true, 'Token is required'],
    unique: true,
    index: true,
  },
  purpose: {
    type: String,
    enum: ['password_reset', 'email_verification'],
    required: [true, 'Purpose is required'],
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }, // Auto-delete expired documents
  },
  isUsed: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Generate reset token
tokenSchema.statics.generateToken = function() {
  return crypto.randomBytes(32).toString('hex');
};

// Static method to find valid token
tokenSchema.statics.findValidToken = async function(token, purpose) {
  return await this.findOne({
    token,
    purpose,
    expiresAt: { $gt: new Date() },
    isUsed: false,
  }).populate('userId');
};

module.exports = mongoose.model('Token', tokenSchema);

