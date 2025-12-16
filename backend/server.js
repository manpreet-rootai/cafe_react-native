const express = require('express');
const http = require('http');
const dotenv = require('dotenv');
const cors = require('cors');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/database');
const errorHandler = require('./middlewares/errorHandler');
const createAdmin = require('./utils/createAdmin');
const Order = require('./models/Order');
const DeliveryLocation = require('./models/DeliveryLocation');
const directionsService = require('./utils/directionsService');
const User = require('./models/User');

// Load env vars
dotenv.config();

// Validate configuration that we need at runtime and provide clear developer guidance
(() => {
  const keys = {
    serverDirectionsKey: process.env.GOOGLE_MAPS_API_KEY,
    expoPublicKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
    fallbackKey: process.env.GOOGLE_MAPS_KEY || process.env.MAPS_API_KEY,
  };

  const hasKey = keys.serverDirectionsKey || keys.expoPublicKey || keys.fallbackKey;
  if (!hasKey) {
    console.warn('\n⚠️  Google Maps API key not configured for Directions API.');
    console.warn('   This will cause the server to fall back to a straight-line route and disable real directions.');
    console.warn('   To fix this, set a Google Maps API key with the Directions API enabled in your environment.');
    console.warn('   Example (Windows PowerShell):');
    console.warn('     $env:GOOGLE_MAPS_API_KEY = "YOUR_SERVER_DIRECTIONS_API_KEY"');
    console.warn('   Or create a file `backend/.env` (not committed) based on `backend/.env.example` and add:');
    console.warn('     GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_DIRECTIONS_API_KEY');
    console.warn('   See https://console.cloud.google.com/apis/library/directions.googleapis.com to enable the Directions API.\n');
  }
})();

// Connect to database
connectDB().then(() => {
  // Create admin user on server startup
  createAdmin();
});

const app = express();
const server = http.createServer(app);

// Ensure uploads directory exists and expose as static assets
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Debug: log incoming requests to verify paths during integration (remove or adjust for production)
app.use((req, _res, next) => {
  console.log(`[REQ] ${req.method} ${req.originalUrl}`);
  next();
});

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? (process.env.FRONTEND_URL || 'http://localhost:8081')
      : '*', // Allow all origins in development
    credentials: true,
  },
});

// Store active connections
const activeDrivers = {}; // { driverId: { socketId, orderId, location, timestamp } }
const activeCustomers = {}; // { customerId: { socketId, orderId, timestamp } }
const activeVendors = {}; // { vendorId: { socketId, orderId, location, timestamp } }

const removeBySocket = (collection, socketId, label) => {
  const entityId = Object.keys(collection).find(
    (id) => collection[id].socketId === socketId
  );
  if (entityId) {
    delete collection[entityId];
    console.log(`${label} ${entityId} disconnected`);
  }
};

// Cache for per-order route requests to avoid hitting the Directions API too often
// Structure: { [orderId]: { lastOrigin: { latitude, longitude }, lastRequestedAt: Number, disabledUntil: Number } }
const orderRouteCache = {};

// Helper: distance between two lat/lng in meters (Haversine)
// Helper: distance between two lat/lng in meters (Haversine)
const distanceMeters = (lat1, lng1, lat2, lng2) => {
  const R = 6371e3; // meters
  const toRad = (v) => (v * Math.PI) / 180;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lng2 - lng1);

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  const joinOrderRoom = async ({ orderId, role, userId }) => {
    if (!orderId || !role || !userId) {
      console.log('❌ Invalid joinOrderRoom data:', { orderId, role, userId });
      return;
    }

    const room = `order:${orderId}`;
    socket.join(room);

    const basePayload = {
      socketId: socket.id,
      orderId,
      timestamp: new Date(),
    };

    if (role === 'customer') {
      activeCustomers[userId] = { ...activeCustomers[userId], ...basePayload };
    } else if (role === 'driver') {
      activeDrivers[userId] = { ...activeDrivers[userId], ...basePayload };
    } else if (role === 'vendor') {
      activeVendors[userId] = { ...activeVendors[userId], ...basePayload };
    }

    console.log(`✅ ${role} ${userId} joined order room ${orderId} (socket: ${socket.id})`);

    const emitDriverSnapshot = (driverId, entry) => {
      if (!entry?.location) return;
      const payload = {
        driverId,
        orderId,
        location: entry.location,
        timestamp: entry.timestamp,
      };
      socket.emit('updateDriverLocation', payload);
    };

    const driverEntry = Object.entries(activeDrivers).find(
      ([, entry]) => entry.orderId === orderId && entry.location
    );
    if (driverEntry) {
      emitDriverSnapshot(driverEntry[0], driverEntry[1]);
    }

  };

  const safeJoin = (payload) => joinOrderRoom(payload).catch((err) => {
    console.error('joinOrderRoom error:', err);
  });

  socket.on('joinOrderRoom', safeJoin);
  socket.on('join_order_room', safeJoin);

  socket.on('joinOrderTracking', ({ customerId, orderId }) => {
    if (customerId && orderId) {
      safeJoin({ orderId, role: 'customer', userId: customerId });
    }
  });

  socket.on('driverStartTracking', ({ driverId, orderId }) => {
    if (driverId && orderId) {
      safeJoin({ orderId, role: 'driver', userId: driverId });
    }
  });

  socket.on('vendorJoinOrder', ({ vendorId, orderId }) => {
    if (vendorId && orderId) {
      safeJoin({ orderId, role: 'vendor', userId: vendorId });
    }
  });

  // Join user room for notifications
  socket.on('joinUserRoom', ({ userId }) => {
    if (userId) {
      socket.join(`user:${userId}`);
      console.log(`✅ User ${userId} joined user room`);
    }
  });

  // Join restaurant room for reservation notifications
  socket.on('joinRestaurantRoom', ({ restaurantId }) => {
    if (restaurantId) {
      socket.join(`restaurant:${restaurantId}`);
      console.log(`✅ Restaurant ${restaurantId} joined restaurant room`);
    }
  });

  const handleDriverLocation = async (data = {}) => {
    const { driverId, orderId, latitude, longitude, heading, speed, accuracy } = data;
    if (!driverId || !orderId || typeof latitude !== 'number' || typeof longitude !== 'number') {
      console.log('❌ Invalid driverLocation data:', { driverId, orderId, latitude, longitude });
      return;
    }

    // Validate coordinates are within reasonable bounds
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      console.log('❌ Invalid coordinates:', { latitude, longitude });
      return;
    }

    const payload = {
      socketId: socket.id,
      orderId,
      location: { 
        latitude, 
        longitude, 
        heading: heading || 0, 
        speed: speed || 0,
        accuracy: accuracy || 0,
      },
      timestamp: new Date(),
    };

    // Update active driver location
    activeDrivers[driverId] = payload;

    // Update user's current location
    try {
      await User.findByIdAndUpdate(driverId, {
        $set: {
          'deliveryInfo.currentLatitude': latitude,
          'deliveryInfo.currentLongitude': longitude,
          'deliveryInfo.lastOnline': new Date(),
        },
      });
    } catch (err) {
      console.error('Failed to update driver info:', err.message);
    }

    // Persist a delivery location history document for this update (TTL index clears old data)
    try {
      await DeliveryLocation.create({
        orderId,
        deliveryPartnerId: driverId,
        location: payload.location,
        timestamp: payload.timestamp,
        orderStatus: (await Order.findById(orderId))?.status || 'out_for_delivery',
      });
    } catch (err) {
      console.warn('Failed to save DeliveryLocation history:', err.message);
    }

    // Broadcast to all clients in the order room
    const orderRoom = `order:${orderId}`;
    const broadcastData = {
      driverId,
      orderId,
      location: payload.location,
      timestamp: payload.timestamp,
    };

    // Emit to room (all participants)
    io.to(orderRoom).emit('updateDriverLocation', broadcastData);
    
    // Acknowledge receipt to driver
    socket.emit('locationAcknowledged', { timestamp: payload.timestamp });

    // --- Directions & route emission (only for orders with customer delivery location) ---
    try {
      const order = await Order.findById(orderId).select('deliveryLocation routeData status');

      if (order && order.deliveryLocation?.latitude && order.deliveryLocation?.longitude) {
            // driver current location
            const origin = payload.location;

            // Emit cached route (if any) together with latest driver location immediately so clients always have
            // something to render while we decide whether to query Directions API.
            if (order.routeData) {
              const cachedCoords = order.routeData.coordinates || [];
              const cachedPolyline = order.routeData.polyline || null;
              const isRealCached = (cachedPolyline && cachedPolyline.length) || (Array.isArray(cachedCoords) && cachedCoords.length > 2);

              if (isRealCached) {
                io.to(orderRoom).emit('orderRouteUpdated', {
                  polyline: cachedPolyline,
                  coordinates: cachedCoords,
                  duration: order.routeData.duration || null,
                  distance: order.routeData.distance || null,
                  driverLoc: origin,
                });
              } else {
                // Cached route is not a multi-point route (likely a fallback) — don't send two-point straight-line.
                io.to(orderRoom).emit('orderRouteUpdated', {
                  polyline: null,
                  coordinates: [],
                  duration: order.routeData.duration || null,
                  distance: order.routeData.distance || null,
                  driverLoc: origin,
                  warning: order.routeData.warning || null,
                });
              }
            }
        const dest = {
          latitude: order.deliveryLocation.latitude,
          longitude: order.deliveryLocation.longitude,
        };

        // Setup cache object for this order
        if (!orderRouteCache[orderId]) orderRouteCache[orderId] = {};

        const cache = orderRouteCache[orderId];
        const now = Date.now();

        // Avoid querying if disabled for a window (e.g., when quota exceeded)
        if (cache.disabledUntil && now < cache.disabledUntil) {
          // skip
        } else {
          const lastOrigin = cache.lastOrigin;
          const lastRequestedAt = cache.lastRequestedAt || 0;

          // Minimum movement threshold in meters to re-query route
          const MOVE_THRESHOLD_METERS = 50; // driver must have moved at least 50m
          // Minimum time between requests
          const MIN_REQ_INTERVAL_MS = 10000; // 10 seconds

          const movedEnough = !lastOrigin || distanceMeters(lastOrigin.latitude, lastOrigin.longitude, origin.latitude, origin.longitude) >= MOVE_THRESHOLD_METERS;
          const waitedEnough = now - lastRequestedAt >= MIN_REQ_INTERVAL_MS;

          if (movedEnough && waitedEnough) {
            // Remember when we requested so we don't flood the API
            cache.lastRequestedAt = now;
            cache.lastOrigin = { latitude: origin.latitude, longitude: origin.longitude };

            // Fetch route from Google Directions via util
            try {
              const routeData = await directionsService.getRouteDirections(origin, dest);

              // If API responded but did not have a route, routeData.polyline may be null
              const routePayload = {
                orderId,
                polyline: routeData.polyline || null,
                coordinates: routeData.coordinates || [],
                distance: routeData.distance || null,
                distanceValue: routeData.distanceValue || null,
                duration: routeData.duration || null,
                durationValue: routeData.durationValue || null,
                timestamp: new Date(),
              };

              // Only persist and emit the route if it's a real multi-point route or polyline was returned
              const isRealRoute = (routePayload.polyline && routePayload.polyline.length) ||
                (Array.isArray(routePayload.coordinates) && routePayload.coordinates.length > 2);

              if (isRealRoute) {
                try {
                  await Order.findByIdAndUpdate(orderId, {
                    $set: {
                      'routeData.polyline': routePayload.polyline,
                      'routeData.coordinates': routePayload.coordinates,
                      'routeData.distance': routePayload.distance,
                      'routeData.distanceValue': routePayload.distanceValue,
                      'routeData.duration': routePayload.duration,
                      'routeData.durationValue': routePayload.durationValue,
                      'routeData.lastUpdated': new Date(),
                    },
                  });
                } catch (err) {
                  console.warn('Failed to update order.routeData:', err.message);
                }

                // Emit only the required properties for frontend and include current driver location
                io.to(orderRoom).emit('orderRouteUpdated', {
                  polyline: routePayload.polyline,
                  coordinates: routePayload.coordinates || [],
                  duration: routePayload.duration,
                  distance: routePayload.distance,
                  driverLoc: origin,
                });
              } else {
                // If API didn't return a real route, don't overwrite previously stored routeData and
                // don't emit two-point straight-line coordinates to clients (they look wrong on the map).
                console.warn('Directions API did not return a real route — skipping persist/emit to avoid straight-line fallback', { orderId });
                io.to(orderRoom).emit('orderRouteUpdated', {
                  polyline: null,
                  coordinates: [],
                  duration: routePayload.duration,
                  distance: routePayload.distance,
                  driverLoc: origin,
                  warning: routeData.warning || null,
                });
              }
            } catch (err) {
              console.error('Failed to fetch or emit route data:', err.message);

              // If the error appears to be from quota limits or directions usage, mark disabledUntil to avoid repeated calls
              if (err && /OVER_QUERY_LIMIT|quota|daily limit/i.test(err.message || '')) {
                cache.disabledUntil = Date.now() + 60 * 60 * 1000; // disable 1 hour
                console.warn('Directions API seems to be limited — disabling route queries for 1 hour for order', orderId);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('Error while handling route update after driver location:', err.message);
    }
  };

  socket.on('driverLocation', (data) => handleDriverLocation(data).catch((err) => console.error('driverLocation error', err)));
  socket.on('update_delivery_location', (data) => handleDriverLocation(data).catch((err) => console.error('update_delivery_location error', err)));

  // Customer live location is not tracked to preserve privacy; rely on saved deliveryLocation

  // Vendor sends location updates (optional for live status)
  socket.on('vendorLocation', (data) => {
    const { vendorId, orderId, latitude, longitude } = data || {};
    if (!vendorId || !orderId) return;

    const payload = {
      socketId: socket.id,
      orderId,
      location: { latitude, longitude },
      timestamp: new Date(),
    };

    activeVendors[vendorId] = {
      ...activeVendors[vendorId],
      ...payload,
    };

    io.to(`order:${orderId}`).emit('updateVendorLocation', {
      vendorId,
      orderId,
      location: payload.location,
      timestamp: payload.timestamp,
    });
  });

  // Handle order arrival notification
  socket.on('orderArrived', (data) => {
    const { orderId, userId } = data || {};
    if (!orderId || !userId) return;

    // Emit to all participants in this order room only
    io.to(`order:${orderId}`).emit(`orderArrived:${userId}`, {
      orderId,
      message: 'Your order has arrived!',
    });
  });

  // Handle chat messages
  socket.on('send_message', async (data) => {
    const { orderId, senderId, receiverId, message, timestamp } = data || {};
    if (!orderId || !senderId || !receiverId || !message) return;

    try {
      const ChatMessage = require('./models/Chat');
      const chatMessage = new ChatMessage({
        orderId,
        senderId,
        receiverId,
        message: message.trim(),
        timestamp: timestamp || new Date(),
      });
      await chatMessage.save();
      await chatMessage.populate('senderId', 'name profilePicture');

      // Emit to order room
      io.to(`order:${orderId}`).emit('receive_message', {
        orderId,
        message: chatMessage.toObject(),
      });
    } catch (error) {
      console.error('Error handling chat message:', error);
    }
  });

  // Handle typing indicator
  socket.on('typing', (data) => {
    const { orderId, userId, isTyping } = data || {};
    if (!orderId || !userId) return;

    socket.to(`order:${orderId}`).emit('user_typing', {
      orderId,
      userId,
      isTyping,
    });
  });

  // Handle reservation status updates (vendor accepts/rejects)
  socket.on('reservation_status_update', (data) => {
    const { reservationId, userId, status } = data || {};
    if (!reservationId || !userId) return;

    // Emit to user
    io.to(`user:${userId}`).emit('reservation_status_update', {
      reservationId,
      status,
      timestamp: new Date(),
    });
  });

  // Heartbeat mechanism for connection health
  socket.on('ping', () => {
    socket.emit('pong', { timestamp: new Date() });
  });

  // Handle reconnection - restore room membership and send latest data
  socket.on('reconnect', async () => {
    console.log('🔄 Client reconnected:', socket.id);
    
    // Find which rooms this socket was in and restore
    const driverEntry = Object.entries(activeDrivers).find(
      ([, entry]) => entry.socketId === socket.id
    );
    if (driverEntry) {
      const [, entry] = driverEntry;
      if (entry.orderId) {
        socket.join(`order:${entry.orderId}`);
        console.log(`✅ Restored driver to room: order:${entry.orderId}`);
      }
    }

    const customerEntry = Object.entries(activeCustomers).find(
      ([, entry]) => entry.socketId === socket.id
    );
    if (customerEntry) {
      const [, entry] = customerEntry;
      if (entry.orderId) {
        socket.join(`order:${entry.orderId}`);
        console.log(`✅ Restored customer to room: order:${entry.orderId}`);
      }
    }
  });

  // Handle disconnection
  socket.on('disconnect', (reason) => {
    console.log('Client disconnected:', socket.id, 'Reason:', reason);
    
    // Don't immediately remove from activeDrivers/Customers on disconnect
    // They might reconnect. Only remove if it's a manual disconnect
    if (reason === 'client namespace disconnect') {
      removeBySocket(activeDrivers, socket.id, 'Driver');
      removeBySocket(activeCustomers, socket.id, 'Customer');
      removeBySocket(activeVendors, socket.id, 'Vendor');
    } else {
      // Update socket ID but keep the entry for reconnection
      const updateSocketId = (collection, socketId, label) => {
        const entityId = Object.keys(collection).find(
          (id) => collection[id].socketId === socketId
        );
        if (entityId) {
          console.log(`${label} ${entityId} disconnected but keeping entry for reconnection`);
        }
      };
      updateSocketId(activeDrivers, socket.id, 'Driver');
      updateSocketId(activeCustomers, socket.id, 'Customer');
      updateSocketId(activeVendors, socket.id, 'Vendor');
    }
  });
});

// Make io available to other modules
app.set('io', io);

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS - configurable origins (use ALLOWED_ORIGINS or FRONTEND_URL)
const rawOrigins = process.env.ALLOWED_ORIGINS;
const envAllowedOrigins = rawOrigins
  ? rawOrigins.split(',').map((o) => o.trim()).filter(Boolean)
  : [];
const isProd = process.env.NODE_ENV === 'production';
const prodFallback = process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : [];
const allowedOrigins = isProd
  ? (envAllowedOrigins.length ? envAllowedOrigins : prodFallback)
  : (envAllowedOrigins.length ? envAllowedOrigins : ['*']);

app.use(cors({
  origin: allowedOrigins.includes('*') ? true : allowedOrigins,
  credentials: true,
}));

// Routes
// Auth routes (support both /api/auth and /auth for compatibility with different base URLs)
const authRoutes = require('./routes/authRoutes');
console.log('[server] mounting auth routes at /api/auth, /auth, /api/api/auth');
app.use('/api/auth', authRoutes);
app.use('/auth', authRoutes);
// Extra guard in case a double /api prefix sneaks in from misconfigured base URLs
app.use('/api/api/auth', authRoutes);
app.use('/api/menu', require('./routes/menuRoutes'));
app.use('/api/restaurants', require('./routes/restaurantRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/vendor', require('./routes/vendorRoutes'));
app.use('/api/delivery', require('./routes/deliveryRoutes'));
app.use('/api/address', require('./routes/addressRoutes'));
app.use('/api/support', require('./routes/supportRoutes'));
app.use('/api/user', require('./routes/userRoutes'));
app.use('/api/directions', require('./routes/directionsRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Server is running' });
});

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, () => {
  console.log(`Server running in ${process.env.NODE_ENV} mode on ${HOST}:${PORT}`);
  console.log(`Socket.IO server ready for real-time connections`);
});
