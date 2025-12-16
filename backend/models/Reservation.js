const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  date: {
    type: Date,
    required: true,
  },
  time: {
    type: String,
    required: true,
  },
  seats: {
    type: Number,
    required: true,
    min: 1,
  },
  guests: {
    type: Number,
    required: true,
    min: 1,
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed', 'rejected'],
    default: 'pending',
    index: true,
  },
  specialNote: {
    type: String,
    default: '',
  },
  specialRequests: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

// Index for efficient querying
reservationSchema.index({ restaurantId: 1, date: 1, status: 1 });
reservationSchema.index({ userId: 1, date: -1 });

module.exports = mongoose.model('Reservation', reservationSchema);

