const mongoose = require('mongoose');

/**
 * Delivery Location History Model
 * Stores location updates for delivery partners during active deliveries
 * Useful for:
 * - Tracking delivery routes
 * - Analytics and optimization
 * - Dispute resolution
 * - Real-time location fallback if socket fails
 */
const deliveryLocationSchema = new mongoose.Schema({
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true,
    index: true,
  },
  deliveryPartnerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  location: {
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
    heading: {
      type: Number,
      default: 0,
    },
    speed: {
      type: Number,
      default: 0,
    },
    accuracy: {
      type: Number,
    },
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
  orderStatus: {
    type: String,
    enum: ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'],
    default: 'out_for_delivery',
  },
}, {
  timestamps: true,
});

// Index for efficient queries
deliveryLocationSchema.index({ orderId: 1, timestamp: -1 });
deliveryLocationSchema.index({ deliveryPartnerId: 1, timestamp: -1 });
deliveryLocationSchema.index({ timestamp: -1 }); // For cleanup queries

// TTL index to auto-delete old records after 30 days
deliveryLocationSchema.index({ timestamp: 1 }, { expireAfterSeconds: 2592000 });

module.exports = mongoose.model('DeliveryLocation', deliveryLocationSchema);

