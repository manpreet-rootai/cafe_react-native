import * as Location from 'expo-location';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import { getSocket } from '../config/socket';

/**
 * Enhanced Location Tracking Service for Delivery Partners
 * Handles background location tracking, battery optimization, and network resilience
 */
class LocationTrackingService {
  constructor() {
    this.locationSubscription = null;
    this.isTracking = false;
    this.lastLocationSent = null;
    this.lastLocationSentTime = 0;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.appState = AppState.currentState;
    this.locationQueue = []; // Queue for locations when socket is disconnected
    this.batteryOptimized = false;
    this.appStateSubscription = null;
    
    // Configuration
    this.config = {
      // Update intervals based on app state
      foregroundInterval: 3000, // 3 seconds when app is active
      backgroundInterval: 5000, // 5 seconds when app is in background
      distanceInterval: 10, // Update every 10 meters
      accuracy: Location.Accuracy.Balanced, // Balanced for battery efficiency
      highAccuracy: Location.Accuracy.High, // High accuracy when needed
      
      // Network resilience
      maxQueueSize: 50, // Max locations to queue when offline
      retryInterval: 2000, // Retry sending queued locations every 2 seconds
    };

    // Bind methods
    this.handleAppStateChange = this.handleAppStateChange.bind(this);
    this.sendLocationToServer = this.sendLocationToServer.bind(this);
    this.processLocationQueue = this.processLocationQueue.bind(this);
  }

  /**
   * Request location permissions (foreground and background)
   */
  async requestPermissions() {
    try {
      // Request foreground permission first
      const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
      
      if (foregroundStatus !== 'granted') {
        throw new Error('Foreground location permission denied');
      }

      let backgroundGranted = false;
      const isExpoGo = Constants.appOwnership === 'expo';

      // Background permissions aren't available in Expo Go or on some platforms
      const canRequestBackground =
        Location.requestBackgroundPermissionsAsync &&
        !(Platform.OS === 'ios' && isExpoGo);

      if (canRequestBackground) {
        try {
          const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
          backgroundGranted = backgroundStatus === 'granted';
          if (!backgroundGranted) {
            console.warn('⚠️ Background location permission denied. Tracking will work only in foreground.');
          }
        } catch (error) {
          console.warn('⚠️ Background location permission unavailable:', error?.message || error);
        }
      } else {
        console.warn(
          '⚠️ Background location permission not available in this environment. ' +
          'Install a development build to enable always-on tracking.'
        );
      }

      return { foreground: true, background: backgroundGranted };
    } catch (error) {
      console.error('Error requesting location permissions:', error);
      throw error;
    }
  }

  /**
   * Start location tracking with battery optimization
   */
  async startTracking({ driverId, orderId, onLocationUpdate, onError }) {
    if (this.isTracking) {
      console.log('📍 Tracking already active');
      return;
    }

    try {
      // Request permissions
      const permissions = await this.requestPermissions();
      if (!permissions.foreground) {
        throw new Error('Location permission denied');
      }

      this.driverId = driverId;
      this.orderId = orderId;
      this.onLocationUpdate = onLocationUpdate;
      this.onError = onError;
      this.isTracking = true;
      this.reconnectAttempts = 0;

      // Set up app state listener
      this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange);

      // Determine accuracy based on battery optimization preference
      const accuracy = this.batteryOptimized 
        ? this.config.accuracy 
        : this.config.highAccuracy;

      // Start location tracking
      this.locationSubscription = await Location.watchPositionAsync(
        {
          accuracy,
          distanceInterval: this.config.distanceInterval,
          timeInterval: this.config.foregroundInterval,
          mayShowUserSettingsDialog: true,
        },
        this.handleLocationUpdate.bind(this)
      );

      // Start processing queued locations
      this.startQueueProcessor();

      console.log('✅ Location tracking started', {
        accuracy: this.batteryOptimized ? 'Balanced' : 'High',
        interval: this.config.foregroundInterval,
      });

      return true;
    } catch (error) {
      console.error('❌ Error starting location tracking:', error);
      this.isTracking = false;
      if (this.onError) {
        this.onError(error);
      }
      return false;
    }
  }

  /**
   * Handle location updates
   */
  handleLocationUpdate(location) {
    if (!this.isTracking) return;

    const { latitude, longitude, heading, speed, accuracy } = location.coords;
    
    const locationData = {
      latitude,
      longitude,
      heading: heading || 0,
      speed: speed || 0,
      accuracy: accuracy || 0,
      timestamp: new Date(),
    };

    // Update last location
    this.lastLocationSent = locationData;

    // Call callback if provided
    if (this.onLocationUpdate) {
      this.onLocationUpdate(locationData);
    }

    // Send to server
    this.sendLocationToServer(locationData);
  }

  /**
   * Send location to server via Socket.IO
   */
  async sendLocationToServer(locationData) {
    const socket = getSocket();

    // Check if socket is connected
    if (!socket || !socket.connected) {
      console.warn('⚠️ Socket not connected, queuing location');
      this.queueLocation(locationData);
      this.attemptReconnection();
      return;
    }

    // Throttle: Don't send if location hasn't changed significantly or too soon
    const now = Date.now();
    const timeSinceLastSend = now - this.lastLocationSentTime;
    const minInterval = this.appState === 'active' 
      ? this.config.foregroundInterval 
      : this.config.backgroundInterval;

    if (timeSinceLastSend < minInterval && this.lastLocationSent) {
      const distance = this.calculateDistance(
        this.lastLocationSent.latitude,
        this.lastLocationSent.longitude,
        locationData.latitude,
        locationData.longitude
      );

      // Only skip if distance is small and time is too soon
      if (distance < 5 && timeSinceLastSend < minInterval) {
        return;
      }
    }

    try {
      const payload = {
        driverId: this.driverId,
        orderId: this.orderId,
        latitude: locationData.latitude,
        longitude: locationData.longitude,
        heading: locationData.heading,
        speed: locationData.speed,
        accuracy: locationData.accuracy,
      };

      socket.emit('driverLocation', payload);
      socket.emit('update_delivery_location', payload);

      this.lastLocationSentTime = now;
      this.reconnectAttempts = 0; // Reset on successful send

      // Process queued locations
      this.processLocationQueue();

      console.log('📍 Location sent:', {
        lat: locationData.latitude.toFixed(6),
        lng: locationData.longitude.toFixed(6),
        speed: Math.round(locationData.speed * 3.6),
      });
    } catch (error) {
      console.error('❌ Error sending location:', error);
      this.queueLocation(locationData);
    }
  }

  /**
   * Queue location when socket is disconnected
   */
  queueLocation(locationData) {
    if (this.locationQueue.length >= this.config.maxQueueSize) {
      // Remove oldest location
      this.locationQueue.shift();
    }
    this.locationQueue.push(locationData);
  }

  /**
   * Process queued locations when socket reconnects
   */
  async processLocationQueue() {
    const socket = getSocket();
    if (!socket || !socket.connected || this.locationQueue.length === 0) {
      return;
    }

    console.log(`📤 Processing ${this.locationQueue.length} queued locations`);

    // Send all queued locations
    while (this.locationQueue.length > 0) {
      const locationData = this.locationQueue.shift();
      await this.sendLocationToServer(locationData);
      
      // Small delay to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  /**
   * Start queue processor to periodically try sending queued locations
   */
  startQueueProcessor() {
    if (this.queueProcessorInterval) {
      clearInterval(this.queueProcessorInterval);
    }

    this.queueProcessorInterval = setInterval(() => {
      this.processLocationQueue();
    }, this.config.retryInterval);
  }

  /**
   * Attempt to reconnect socket
   */
  attemptReconnection() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('❌ Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const socket = getSocket();
    
    if (socket && !socket.connected) {
      console.log(`🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      socket.connect();
    }
  }

  /**
   * Handle app state changes (foreground/background)
   */
  handleAppStateChange(nextAppState) {
    if (this.appState.match(/inactive|background/) && nextAppState === 'active') {
      console.log('📱 App has come to the foreground');
      // App came to foreground - can use higher accuracy
      this.updateTrackingSettings();
    } else if (this.appState === 'active' && nextAppState.match(/inactive|background/)) {
      console.log('📱 App has gone to the background');
      // App went to background - optimize for battery
      this.updateTrackingSettings(true);
    }
    
    this.appState = nextAppState;
  }

  /**
   * Update tracking settings based on app state
   */
  async updateTrackingSettings(isBackground = false) {
    if (!this.isTracking || !this.locationSubscription) {
      return;
    }

    // Stop current subscription
    await this.locationSubscription.remove();

    // Restart with new settings
    const accuracy = isBackground || this.batteryOptimized
      ? this.config.accuracy
      : this.config.highAccuracy;

    const timeInterval = isBackground
      ? this.config.backgroundInterval
      : this.config.foregroundInterval;

    this.locationSubscription = await Location.watchPositionAsync(
      {
        accuracy,
        distanceInterval: this.config.distanceInterval,
        timeInterval,
        mayShowUserSettingsDialog: false,
      },
      this.handleLocationUpdate.bind(this)
    );

    console.log('🔄 Tracking settings updated:', {
      accuracy: isBackground ? 'Balanced' : 'High',
      interval: timeInterval,
      background: isBackground,
    });
  }

  /**
   * Stop location tracking
   */
  async stopTracking() {
    if (!this.isTracking) {
      return;
    }

    this.isTracking = false;

    // Remove app state listener
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }

    // Stop location subscription
    if (this.locationSubscription) {
      await this.locationSubscription.remove();
      this.locationSubscription = null;
    }

    // Clear queue processor
    if (this.queueProcessorInterval) {
      clearInterval(this.queueProcessorInterval);
      this.queueProcessorInterval = null;
    }

    // Clear queue
    this.locationQueue = [];
    this.lastLocationSent = null;
    this.lastLocationSentTime = 0;

    console.log('🛑 Location tracking stopped');
  }

  /**
   * Enable/disable battery optimization mode
   */
  setBatteryOptimized(enabled) {
    this.batteryOptimized = enabled;
    if (this.isTracking) {
      this.updateTrackingSettings(this.appState !== 'active');
    }
  }

  /**
   * Calculate distance between two coordinates (Haversine formula)
   */
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  /**
   * Get current tracking status
   */
  getStatus() {
    return {
      isTracking: this.isTracking,
      lastLocation: this.lastLocationSent,
      queuedLocations: this.locationQueue.length,
      reconnectAttempts: this.reconnectAttempts,
      appState: this.appState,
      batteryOptimized: this.batteryOptimized,
    };
  }
}

// Export singleton instance
export default new LocationTrackingService();

