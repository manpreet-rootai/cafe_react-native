const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { Schema } = mongoose;

const userSchema = new Schema({
  name: {
    type: String,
    required: [true, 'Please add a name'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    minlength: 6,
    select: false,
  },
  role: {
    type: String,
    enum: ['customer', 'vendor', 'delivery_partner', 'admin'],
    default: 'customer',
  },
  phone: {
    type: String,
    trim: true,
  },
  address: {
    type: String,
    trim: true,
  },
  location: {
    type: String,
    trim: true,
  },
  latitude: {
    type: Number,
  },
  longitude: {
    type: Number,
  },
  profilePicture: {
    type: String,
    trim: true,
  },
  loyaltyPoints: {
    type: Number,
    default: 0,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  vendorInfo: {
    cafeName: String,
    location: String,
    latitude: Number,
    longitude: Number,
    restaurantImage: String,
    profileImage: String,
    cuisines: [String],
    priceForOne: Number,
    rating: {
      type: Number,
      default: 4.5,
    },
    ratingCount: {
      type: Number,
      default: 100,
    },
    averageDeliveryTime: {
      type: String,
      default: '30-35 mins',
    },
    isOpen: {
      type: Boolean,
      default: false,
    },
  },
  deliveryInfo: {
    vehicleType: String,
    vehicleNumber: String,
    licenseNumber: String,
    profileImage: String,
    currentLatitude: Number,
    currentLongitude: Number,
    serviceRadius: {
      type: Number,
      default: 5,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    lastOnline: Date,
    bio: String,
    rating: {
      type: Number,
      default: 4.8,
    },
    ratingCount: {
      type: Number,
      default: 0,
    },
    ratingTotal: {
      type: Number,
      default: 0,
    },
  },
  isEmailVerified: {
    type: Boolean,
    default: false,
  },
  // Legacy fields - kept for backward compatibility but prefer using OTP and Token models
  verificationToken: {
    type: String,
  },
  otp: {
    type: String,
    select: false,
  },
  otpExpiresAt: {
    type: Date,
  },
}, {
  timestamps: true,
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Match password method
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);

