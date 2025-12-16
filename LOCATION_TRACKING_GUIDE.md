# Real-Time Location Tracking Implementation Guide

## Overview
This document explains the end-to-end real-time location tracking system for delivery partners and customers.

## Architecture

### Flow Diagram
```
Delivery Partner App → Socket.IO → Backend Server → Socket.IO → Customer App
     (GPS)              (emit)        (broadcast)      (emit)      (Map Update)
```

## Components

### 1. Backend Socket.IO Server (`backend/server.js`)

**Key Features:**
- Receives `driverLocation` events from delivery partners
- Stores active driver locations in memory (`activeDrivers` object)
- Broadcasts `updateDriverLocation` to all clients in the order room
- Handles room joining via `joinOrderRoom` event
- Sends existing driver location when customer joins room

**Key Events:**
- `joinOrderRoom`: Join a room for order tracking
- `driverLocation`: Receive location updates from delivery partner
- `updateDriverLocation`: Broadcast location to customers
- `customerLocation`: Receive customer location (optional)

**Room Structure:**
- Room name: `order:${orderId}`
- All participants (customer, driver, vendor) join the same room

### 2. Delivery Partner App (`frontend/screens/delivery/DriverTrackingScreen.js`)

**Key Features:**
- Uses `expo-location` to get GPS coordinates
- Sends location every 2-3 seconds via Socket.IO
- Auto-starts tracking when order status is `out_for_delivery`
- Handles socket reconnection automatically

**Location Sending:**
```javascript
socket.emit('driverLocation', {
  driverId: user._id,
  orderId: orderId,
  latitude,
  longitude,
  heading: heading || 0,
  speed: speed || 0,
});
```

**Location Watch Settings:**
- Accuracy: `Location.Accuracy.High`
- Distance Interval: 10 meters
- Time Interval: 2000ms (2 seconds)

### 3. Customer App (`frontend/screens/user/OrderTrackingScreen.js`)

**Key Features:**
- Joins order room when viewing tracking screen
- Listens for `updateDriverLocation` events
- Updates map marker when driver location changes
- Smoothly animates map to follow driver

**Location Receiving:**
```javascript
socket.on('updateDriverLocation', (data) => {
  if (data.orderId === orderId) {
    setDriverLocation({
      latitude: data.location.latitude,
      longitude: data.location.longitude,
      heading: data.location.heading,
      speed: data.location.speed,
    });
    // Update map...
  }
});
```

## Testing

### 1. Test Socket Connection

**Backend Console:**
```bash
# Should see:
✅ Client connected: <socket-id>
✅ driver <driver-id> joined order room <order-id>
✅ Driver <driver-id> location broadcasted to 1 client(s) in room order:<order-id>
```

**Frontend Console (Delivery Partner):**
```bash
✅ Socket.IO connected: http://192.168.1.6:4000
📡 Joining order room as driver: { userId: '...', orderId: '...' }
📍 Location sent to server: { latitude: '28.613900', longitude: '77.209000', speed: 0 }
```

**Frontend Console (Customer):**
```bash
✅ Socket.IO connected: http://192.168.1.6:4000
📡 Joining order room as customer: { userId: '...', orderId: '...' }
🚴 Driver location update received: { latitude: 28.6139, longitude: 77.2090, speed: 0 }
```

### 2. Test with Postman (Socket.IO Testing)

**Install Socket.IO Client:**
```bash
npm install socket.io-client
```

**Test Script:**
```javascript
const io = require('socket.io-client');

const socket = io('http://localhost:4000', {
  transports: ['websocket', 'polling']
});

socket.on('connect', () => {
  console.log('Connected:', socket.id);
  
  // Join as driver
  socket.emit('joinOrderRoom', {
    role: 'driver',
    userId: 'test-driver-id',
    orderId: 'test-order-id'
  });
  
  // Send location update
  setInterval(() => {
    socket.emit('driverLocation', {
      driverId: 'test-driver-id',
      orderId: 'test-order-id',
      latitude: 28.6139 + (Math.random() * 0.01),
      longitude: 77.2090 + (Math.random() * 0.01),
      heading: Math.random() * 360,
      speed: Math.random() * 50
    });
  }, 2000);
});

socket.on('updateDriverLocation', (data) => {
  console.log('Location broadcast received:', data);
});
```

### 3. Test Location Updates

1. **Start Backend:**
   ```bash
   cd backend
   npm start
   ```

2. **Start Frontend (Delivery Partner):**
   - Open app as delivery partner
   - Navigate to an order with status `out_for_delivery`
   - Should see "Tracking Active" and location updates in console

3. **Start Frontend (Customer):**
   - Open app as customer
   - Navigate to same order tracking screen
   - Should see driver marker moving on map

## Common Issues & Fixes

### Issue 1: Socket Not Connecting

**Symptoms:**
- Console shows "Socket.IO connection error"
- No location updates received

**Fixes:**
1. Check backend is running on port 4000
2. Verify IP address in `frontend/config/socket.js` matches your computer's IP
3. Check firewall isn't blocking port 4000
4. Ensure both devices are on same WiFi network

### Issue 2: Location Not Updating on Customer Map

**Symptoms:**
- Driver is sending locations
- Customer map shows no movement

**Fixes:**
1. Check customer joined order room (check console logs)
2. Verify `updateDriverLocation` event is being received
3. Check `driverLocation` state is updating (add console.log)
4. Ensure map marker is using `driverLocation` state

### Issue 3: Background Location Not Working

**Symptoms:**
- Location stops updating when app goes to background

**Fixes:**
1. Request background location permission:
   ```javascript
   await Location.requestBackgroundPermissionsAsync();
   ```
2. Use `Location.startLocationUpdatesAsync` with `TaskManager` for background tracking
3. Configure app.json for background location:
   ```json
   {
     "expo": {
       "plugins": [
         [
           "expo-location",
           {
             "locationAlwaysAndWhenInUsePermission": "Allow $(PRODUCT_NAME) to use your location."
           }
         ]
       ]
     }
   }
   ```

### Issue 4: Battery Drain

**Symptoms:**
- App drains battery quickly

**Fixes:**
1. Increase `distanceInterval` to 20-50 meters
2. Increase `timeInterval` to 5000ms (5 seconds)
3. Stop tracking when order is delivered
4. Use `Location.Accuracy.Balanced` instead of `High`

### Issue 5: Socket Reconnection Issues

**Symptoms:**
- Connection drops frequently
- Location updates stop

**Fixes:**
1. Socket.IO auto-reconnects by default (configured in `socket.js`)
2. Check network stability
3. Add manual reconnection on disconnect:
   ```javascript
   socket.on('disconnect', () => {
     setTimeout(() => socket.connect(), 2000);
   });
   ```

## MongoDB Schema (Optional)

A `DeliveryLocation` model is provided for storing location history:

```javascript
// Uncomment in server.js to enable:
const DeliveryLocation = require('./models/DeliveryLocation');
await DeliveryLocation.create({
  orderId,
  deliveryPartnerId: driverId,
  location: payload.location,
  orderStatus: 'out_for_delivery',
});
```

**Benefits:**
- Track delivery routes
- Analytics and optimization
- Dispute resolution
- Fallback if socket fails

**Cleanup:**
- Records auto-delete after 30 days (TTL index)

## Performance Optimization

1. **Throttle Location Updates:**
   - Only send if location changed by >10 meters
   - Or send every 3-5 seconds max

2. **Reduce Map Animations:**
   - Only animate map if driver moved >50 meters
   - Use `setRegion` instead of `animateToRegion` for frequent updates

3. **Connection Pooling:**
   - Reuse socket connections
   - Don't create new socket per screen

## Security Considerations

1. **Validate Location Data:**
   - Check latitude/longitude ranges
   - Verify user owns the order
   - Rate limit location updates

2. **Room Access Control:**
   - Verify user has access to order before joining room
   - Use JWT tokens for authentication

3. **Data Privacy:**
   - Only share location during active delivery
   - Clear location data after delivery

## Next Steps

1. ✅ Basic real-time tracking implemented
2. ⏳ Add location history storage (optional)
3. ⏳ Add route optimization
4. ⏳ Add ETA calculation
5. ⏳ Add push notifications for location updates

