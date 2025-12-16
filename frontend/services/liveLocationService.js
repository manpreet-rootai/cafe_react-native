import * as Location from 'expo-location';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import { getSocket } from '../config/socket';
import api from '../config/api';

/**
 * Enhanced Live Location Tracking Service
 * Handles high-accuracy GPS tracking with smooth animations
 */
class LiveLocationService {
  constructor() {
    this.locationSubscription = null;
    this.isTracking = false;
    this.lastLocation = null;
    this.updateInterval = 4000; // 4 seconds (between 3-5 seconds)
    this.lastApiUpdate = 0;
    this.driverId = null;
    this.orderId = null;
    this.onLocationUpdate = null;
    this.appState = AppState.currentState;
    this.appStateSubscription = null;
  }

  /**
   * Request location permissions
   */
  async requestPermissions() {
    try {
      // Request foreground permission
      const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
      
      if (foregroundStatus !== 'granted') {
        throw new Error('Foreground location permission denied');
      }

      // Request background permission (if available)
      let backgroundGranted = false;
      const isExpoGo = Constants.appOwnership === 'expo';
      const canRequestBackground =
        Location.requestBackgroundPermissionsAsync &&
        !(Platform.OS === 'ios' && isExpoGo);

      if (canRequestBackground) {
        try {
          const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
          backgroundGranted = backgroundStatus === 'granted';
        } catch (error) {
          console.warn('Background permission unavailable:', error);
        }
      }

      return { foreground: true, background: backgroundGranted };
    } catch (error) {
      console.error('Error requesting permissions:', error);
      throw error;
    }
  }

  /**
   * Start continuous location tracking
   */
  async startTracking({ driverId, orderId, onLocationUpdate }) {
    if (this.isTracking) {
      console.log('📍 Tracking already active');
      return;
    }

    try {
      // Request permissions
      await this.requestPermissions();

      this.driverId = driverId;
      this.orderId = orderId;
      this.onLocationUpdate = onLocationUpdate;
      this.isTracking = true;
      this.lastApiUpdate = 0;

      // Set up app state listener
      this.appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
        this.appState = nextAppState;
      });

      // Start high-accuracy location tracking
      this.locationSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5, // Update every 5 meters
          timeInterval: this.updateInterval,
          mayShowUserSettingsDialog: true,
        },
        this.handleLocationUpdate.bind(this)
      );

      console.log('✅ Live location tracking started');
      return true;
    } catch (error) {
      console.error('❌ Error starting tracking:', error);
      this.isTracking = false;
      throw error;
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
    this.lastLocation = locationData;

    // Call callback for UI updates
    if (this.onLocationUpdate) {
      this.onLocationUpdate(locationData);
    }

    // Send to backend (throttled to every 4 seconds)
    const now = Date.now();
    if (now - this.lastApiUpdate >= this.updateInterval) {
      this.sendLocationToBackend(locationData);
      this.lastApiUpdate = now;
    }
  }

  /**
   * Send location to backend via REST API and WebSocket
   */
  async sendLocationToBackend(locationData) {
    if (!this.driverId || !this.orderId) return;

    const payload = {
      orderId: this.orderId,
      partnerId: this.driverId,
      latitude: locationData.latitude,
      longitude: locationData.longitude,
    };

    // Send via REST API
    try {
      await api.post('/delivery/update-location', payload);
    } catch (error) {
      console.warn('⚠️ REST API update failed:', error.message);
    }

    // Send via WebSocket
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit('partner_location_update', payload);
    }
  }

  /**
   * Stop location tracking
   */
  async stopTracking() {
    if (!this.isTracking) return;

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

    this.lastLocation = null;
    this.driverId = null;
    this.orderId = null;
    this.onLocationUpdate = null;

    console.log('🛑 Live location tracking stopped');
  }

  /**
   * Get current tracking status
   */
  getStatus() {
    return {
      isTracking: this.isTracking,
      lastLocation: this.lastLocation,
    };
  }
}

// Export singleton instance
export default new LiveLocationService();

