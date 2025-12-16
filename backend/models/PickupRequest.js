const mongoose = require('mongoose');

const pickupRequestSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    deliveryPartnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'completed'],
      default: 'pending',
    },
    vendorLocation: {
      latitude: Number,
      longitude: Number,
      address: String,
    },
    message: String,
    respondedAt: Date,
    acceptedAt: Date,
    rejectedAt: Date,
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('PickupRequest', pickupRequestSchema);

