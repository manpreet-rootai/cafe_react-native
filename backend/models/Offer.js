const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
  },
  discountType: {
    type: String,
    enum: ['percentage', 'fixed', 'buy_one_get_one'],
    required: true,
  },
  discountValue: {
    type: Number,
    required: true,
    min: 0,
  },
  code: {
    type: String,
    unique: true,
    trim: true,
    uppercase: true,
  },
  validFrom: {
    type: Date,
    required: true,
  },
  validUntil: {
    type: Date,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  minOrderAmount: {
    type: Number,
    default: 0,
  },
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Offer', offerSchema);

