const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  menuItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MenuItem',
    required: true,
  },
  name: String,
  price: Number,
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
});

const orderSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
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
    default: null,
  },
  items: [orderItemSchema],
  totalPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'],
    default: 'pending',
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending',
  },
  paymentMethod: {
    type: String,
    enum: ['upi', 'card', 'cod'],
    default: 'cod',
  },
  paymentDetails: {
    upiId: String,
    cardHolder: String,
    cardLast4: String,
    cardExpiry: String,
    paymentReference: String,
  },
  deliveryAddress: {
    type: String,
    required: true,
  },
  deliveryPhone: {
    type: String,
    required: true,
  },
  deliveryLocation: {
    fullAddress: String,
    area: String,
    city: String,
    state: String,
    pincode: String,
    country: String,
    latitude: Number,
    longitude: Number,
    landmark: String,
  },
  // Real-time tracking locations
  driverLocation: {
    latitude: Number,
    longitude: Number,
    heading: Number,
    speed: Number,
    timestamp: Date,
  },
  customerLocation: {
    latitude: Number,
    longitude: Number,
    timestamp: Date,
  },
  // Route data for real-time tracking
  routeData: {
    polyline: String, // Encoded polyline from Google Directions API
    coordinates: [{
      latitude: Number,
      longitude: Number,
    }],
    distance: String, // e.g., "2.5 km"
    distanceValue: Number, // in meters
    duration: String, // e.g., "12 min"
    durationValue: Number, // in seconds
    lastUpdated: Date,
  },
  specialInstructions: {
    type: String,
    default: '',
  },
  cancellationRequest: {
    requested: {
      type: Boolean,
      default: false,
    },
    reason: {
      type: String,
      default: '',
    },
    requestedAt: {
      type: Date,
    },
  },
  cancellationResponse: {
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected'],
      default: 'pending',
    },
    reason: {
      type: String,
      default: '',
    },
    respondedAt: {
      type: Date,
    },
  },
  deliveryTimeline: {
    assignedAt: {
      type: Date,
    },
    pickedUpAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
  },
  ratings: {
    food: {
      type: Number,
      min: 0,
      max: 5,
    },
    delivery: {
      type: Number,
      min: 0,
      max: 5,
    },
    comment: {
      type: String,
      trim: true,
    },
    ratedAt: Date,
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Order', orderSchema);

