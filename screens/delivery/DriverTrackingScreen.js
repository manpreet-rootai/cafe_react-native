import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrder, updateOrderStatus } from '../../redux/slices/orderSlice';
import { updateDeliveryLocation } from '../../redux/slices/deliverySlice';
import { getMe } from '../../redux/slices/authSlice';
import { initializeSocket, getSocket } from '../../config/socket';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import locationTrackingService from '../../services/locationTrackingService';
import { getRouteBetweenPoints } from '../../services/directions';

const DriverTrackingScreen = ({ route, navigation }) => {
  // Safe navigation params access
  const orderId = route?.params?.orderId || null;
  const dispatch = useDispatch();
  const { currentOrder, loading } = useSelector((state) => state.orders);
  const { user, initialized } = useSelector((state) => state.auth);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [customerLocation, setCustomerLocation] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [trackingStatus, setTrackingStatus] = useState(null);
  const [routeToCustomer, setRouteToCustomer] = useState(null);
  const [routeToRestaurant, setRouteToRestaurant] = useState(null);
  const mapRef = useRef(null);
  const locationSyncRef = useRef(Date.now());
  const routeCacheRef = useRef({
    customerKey: null,
    restaurantKey: null,
  });

  const [userFetchAttempted, setUserFetchAttempted] = useState(false);

  useEffect(() => {
    // Wait for auth to be initialized
    if (!orderId || !initialized) {
      console.log('⏳ Waiting for auth initialization...', { orderId, initialized });
      return;
    }

    // Try to fetch user if not loaded (non-blocking)
    if (!user?._id && !userFetchAttempted) {
      console.log('⏳ User not loaded, fetching user data...');
      setUserFetchAttempted(true);
      dispatch(getMe())
        .unwrap()
        .then((userData) => {
          console.log('✅ User data loaded:', userData?._id || userData?.id);
        })
        .catch((err) => {
          console.warn('Failed to fetch user data:', err);
          // Retry after 3 seconds
          setTimeout(() => {
            if (!user?._id) {
              dispatch(getMe()).unwrap().catch(() => {});
            }
          }, 3000);
        });
    }

    // Initialize tracking immediately (don't wait for user._id)
    dispatch(fetchOrder(orderId));
    initializeSocketConnection();
    requestLocationPermission();

    return () => {
      locationTrackingService.stopTracking();
      stopTracking();
      const socket = getSocket();
      if (socket) {
        socket.off('updateCustomerLocation');
        socket.off('send_location_to_delivery_partner');
        socket.off('connect');
        socket.off('disconnect');
      }
    };
  }, [orderId, initialized, dispatch]);

  // Separate effect: Join socket room when user._id becomes available
  useEffect(() => {
    if (user?._id && socketConnected && orderId) {
      const socket = getSocket();
      if (socket && socket.connected) {
        console.log('📡 User ID available, joining order room as driver:', { userId: user._id, orderId });
        socket.emit('joinOrderRoom', {
          role: 'driver',
          userId: user._id,
          orderId,
        });
      }
    }
  }, [user?._id, socketConnected, orderId]);

  const initializeSocketConnection = () => {
    const socket = initializeSocket();
    
    if (!socket) {
      console.error('Failed to initialize socket');
      return;
    }

    // Join room will be handled by separate effect when user._id is available

    socket.on('connect', () => {
      setSocketConnected(true);
      console.log('✅ Socket connected for driver tracking');
      // Room joining will be handled by separate effect when user._id is available
    });

    socket.on('connect_error', (error) => {
      console.error('❌ Socket connection error:', error);
      setSocketConnected(false);
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
      console.log('Socket disconnected');
    });

    // Listen for customer location updates
    const handleCustomerLocation = (data) => {
      if (data.orderId === orderId && data.location) {
        setCustomerLocation({
          latitude: data.location.latitude,
          longitude: data.location.longitude,
        });
      }
    };

    socket.on('updateCustomerLocation', handleCustomerLocation);
    socket.on('send_location_to_delivery_partner', handleCustomerLocation);
  };

  const requestLocationPermission = async () => {
    try {
      // Service will handle permission requests
      return true;
    } catch (err) {
      console.warn('Error requesting location permission:', err);
      return false;
    }
  };

  const startTracking = async () => {
    if (isTracking) return;

    // Try to fetch user if not available, but don't block tracking
    if (!user?._id && !userFetchAttempted) {
      console.log('⏳ User not loaded, fetching...');
      setUserFetchAttempted(true);
      dispatch(getMe())
        .unwrap()
        .catch((err) => {
          console.warn('Failed to fetch user:', err);
        });
    }

    // Don't block on user._id - start tracking and user._id will be used when available

    if (!orderId) {
      Alert.alert('Error', 'Order ID is missing. Please go back and try again.');
      return;
    }

    const socket = getSocket();
    if (!socket || !socket.connected) {
      Alert.alert('Error', 'Socket not connected. Please try again.');
      return;
    }

    // Check if we have user._id, if not, wait a bit and retry
    if (!user?._id) {
      console.log('⏳ Waiting for user._id to start tracking...');
      // Wait 2 seconds for user data to load
      setTimeout(() => {
        if (user?._id) {
          startTracking();
        } else {
          Alert.alert('Error', 'User data is loading. Please wait a moment and try again.');
        }
      }, 2000);
      return;
    }

    try {
      setIsTracking(true);

      // Start tracking using the service
      const started = await locationTrackingService.startTracking({
        driverId: user._id,
        orderId: orderId,
        onLocationUpdate: (locationData) => {
          setCurrentLocation(locationData);
          setTrackingStatus(locationTrackingService.getStatus());

          // Update Redux state periodically
          if (Date.now() - locationSyncRef.current > 15000) {
            locationSyncRef.current = Date.now();
            dispatch(updateDeliveryLocation({ 
              latitude: locationData.latitude, 
              longitude: locationData.longitude 
            }));
          }

          // Update map smoothly
          if (mapRef.current) {
            mapRef.current.animateToRegion({
              latitude: locationData.latitude,
              longitude: locationData.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }, 1000);
          }
        },
        onError: (error) => {
          console.error('Location tracking error:', error);
          Alert.alert('Error', error.message || 'Failed to start location tracking');
          setIsTracking(false);
        },
      });

      if (!started) {
        setIsTracking(false);
      } else {
        // Update status periodically
        const statusInterval = setInterval(() => {
          if (isTracking) {
            setTrackingStatus(locationTrackingService.getStatus());
          } else {
            clearInterval(statusInterval);
          }
        }, 2000);
      }
    } catch (error) {
      console.error('Error starting tracking:', error);
      Alert.alert('Error', 'Failed to start location tracking');
      setIsTracking(false);
    }
  };

  const stopTracking = async () => {
    await locationTrackingService.stopTracking();
    setIsTracking(false);
    setTrackingStatus(null);
  };

  // Auto-start tracking when order is out for delivery and user is loaded
  useEffect(() => {
    if (
      currentOrder?.status === 'out_for_delivery' && 
      !isTracking && 
      user?._id && 
      orderId &&
      socketConnected
    ) {
      console.log('🚀 Auto-starting tracking for delivery partner', {
        hasUser: !!user?._id,
        orderId,
        socketConnected,
      });
      // Small delay to ensure everything is ready
      const timer = setTimeout(() => {
        startTracking();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [currentOrder?.status, isTracking, user?._id, orderId, socketConnected]);

  // Fetch route from driver to customer while order is out for delivery
  useEffect(() => {
    if (
      currentOrder?.status !== 'out_for_delivery' ||
      !currentLocation ||
      !customerLocation
    ) {
      return;
    }

    let isCancelled = false;
    const origin = {
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
    };
    const destination = {
      latitude: customerLocation.latitude,
      longitude: customerLocation.longitude,
    };
    const key = `${origin.latitude.toFixed(4)}-${origin.longitude.toFixed(4)}-${destination.latitude.toFixed(
      4
    )}-${destination.longitude.toFixed(4)}`;

    if (
      routeCacheRef.current.customerKey === key &&
      routeToCustomer?.coordinates?.length
    ) {
      return;
    }

    routeCacheRef.current.customerKey = key;

    const fetchRoute = async () => {
      const route = await getRouteBetweenPoints(origin, destination);
      if (!isCancelled && route) {
        setRouteToCustomer(route);
      }
    };

    fetchRoute();

    return () => {
      isCancelled = true;
    };
  }, [
    currentOrder?.status,
    currentLocation?.latitude,
    currentLocation?.longitude,
    customerLocation?.latitude,
    customerLocation?.longitude,
  ]);

  // Fetch route from driver to restaurant before pickup
  useEffect(() => {
    if (
      currentOrder?.status === 'out_for_delivery' ||
      !currentLocation ||
      !currentOrder?.vendorId?.vendorInfo?.latitude ||
      !currentOrder?.vendorId?.vendorInfo?.longitude
    ) {
      return;
    }

    let isCancelled = false;
    const origin = {
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
    };
    const destination = {
      latitude: currentOrder.vendorId.vendorInfo.latitude,
      longitude: currentOrder.vendorId.vendorInfo.longitude,
    };
    const key = `${origin.latitude.toFixed(4)}-${origin.longitude.toFixed(4)}-${destination.latitude.toFixed(
      4
    )}-${destination.longitude.toFixed(4)}`;

    if (
      routeCacheRef.current.restaurantKey === key &&
      routeToRestaurant?.coordinates?.length
    ) {
      return;
    }

    routeCacheRef.current.restaurantKey = key;

    const fetchRoute = async () => {
      const route = await getRouteBetweenPoints(origin, destination);
      if (!isCancelled && route) {
        setRouteToRestaurant(route);
      }
    };

    fetchRoute();

    return () => {
      isCancelled = true;
    };
  }, [
    currentOrder?.status,
    currentLocation?.latitude,
    currentLocation?.longitude,
    currentOrder?.vendorId?.vendorInfo?.latitude,
    currentOrder?.vendorId?.vendorInfo?.longitude,
  ]);

  // Update customer location from order delivery location
  useEffect(() => {
    if (
      currentOrder?.deliveryLocation?.latitude &&
      currentOrder?.deliveryLocation?.longitude
    ) {
      setCustomerLocation({
        latitude: currentOrder.deliveryLocation.latitude,
        longitude: currentOrder.deliveryLocation.longitude,
      });
    }
  }, [currentOrder?.deliveryLocation]);

  const handleStatusUpdate = async (status) => {
    try {
      await dispatch(updateOrderStatus({ orderId, status })).unwrap();
      if (status === 'delivered') {
        stopTracking();
        Alert.alert('Success', 'Order marked as delivered', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Success', 'Order status updated');
      }
    } catch (error) {
      Alert.alert('Error', error || 'Failed to update status');
    }
  };

  // Show loading only if order is loading or auth not initialized
  // Don't block on user._id - map can show without it
  // Check for invalid orderId after all hooks
  if (!orderId) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
        <Text style={styles.loadingText}>Invalid order ID</Text>
      </View>
    );
  }

  if (loading || !currentOrder || !initialized) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
        {!initialized && (
          <Text style={styles.loadingText}>Initializing...</Text>
        )}
        {initialized && loading && (
          <Text style={styles.loadingText}>Loading order data...</Text>
        )}
      </View>
    );
  }

  const restaurantLocation =
    currentOrder?.vendorId?.vendorInfo?.latitude && currentOrder?.vendorId?.vendorInfo?.longitude
      ? {
          latitude: currentOrder.vendorId.vendorInfo.latitude,
          longitude: currentOrder.vendorId.vendorInfo.longitude,
        }
      : null;

  const initialRegion = currentLocation || customerLocation || restaurantLocation || {
    latitude: 28.6139,
    longitude: 77.2090,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.orderId}>Order #{currentOrder._id.slice(-6)}</Text>
          <Text style={styles.statusText}>
            {currentOrder.status.replace('_', ' ').toUpperCase()}
          </Text>
        </View>
        <View style={styles.headerRight}>
          {socketConnected && (
            <View style={styles.connectionIndicator}>
              <View style={styles.connectionDot} />
            </View>
          )}
        </View>
      </View>

      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          showsUserLocation={true}
          showsMyLocationButton={true}
          followsUserLocation={isTracking}
        >
          {currentLocation && (
            <Marker
              coordinate={{
                latitude: currentLocation.latitude,
                longitude: currentLocation.longitude,
              }}
              title="Your Location"
              description="Driver"
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.driverMarker}>
                <Ionicons name="bicycle" size={30} color="#fff" />
              </View>
            </Marker>
          )}
          {restaurantLocation && currentOrder.status !== 'out_for_delivery' && (
            <Marker
              coordinate={restaurantLocation}
              title="Restaurant"
              description="Pickup Location"
            >
              <View style={styles.restaurantMarker}>
                <Ionicons name="storefront" size={22} color="#fff" />
              </View>
            </Marker>
          )}

          {customerLocation && (
            <Marker
              coordinate={{
                latitude: customerLocation.latitude,
                longitude: customerLocation.longitude,
              }}
              title="Customer Location"
              description="Delivery Address"
              pinColor="#007AFF"
            >
              <View style={styles.customerMarker}>
                <Ionicons name="location" size={20} color="#fff" />
              </View>
            </Marker>
          )}
          {/* Route from driver to customer (only when tracking is active and order is out for delivery) */}
          {routeToRestaurant?.coordinates?.length &&
            currentOrder.status !== 'out_for_delivery' && (
              <Polyline
                coordinates={routeToRestaurant.coordinates}
                strokeColor="#F97316"
                strokeWidth={5}
              />
            )}

          {routeToCustomer?.coordinates?.length &&
            currentOrder.status === 'out_for_delivery' && (
              <Polyline
                coordinates={routeToCustomer.coordinates}
                strokeColor="#14A800"
                strokeWidth={5}
              />
            )}
        </MapView>

        <View style={styles.mapOverlay}>
          <View style={styles.trackingCard}>
            <View style={styles.trackingHeaderRow}>
              <View style={styles.trackingHeaderText}>
                <Text style={styles.trackingLabel}>Live Route</Text>
                <Text style={styles.trackingSubLabel}>
                  {currentOrder.status === 'out_for_delivery'
                    ? 'Delivering to customer'
                    : 'Heading to restaurant'}
                </Text>
              </View>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: isTracking ? '#DCFCE7' : '#FFE4E6' },
                ]}
              >
                <Ionicons
                  name={isTracking ? 'radio-button-on' : 'radio-button-off'}
                  size={14}
                  color={isTracking ? '#16A34A' : '#DC2626'}
                />
                <Text
                  style={[
                    styles.statusPillText,
                    { color: isTracking ? '#166534' : '#B91C1C' },
                  ]}
                >
                  {isTracking ? 'Tracking' : 'Paused'}
                </Text>
              </View>
            </View>

            <View style={styles.routeStatsRow}>
              <View style={styles.routeStat}>
                <Ionicons name="navigate-outline" size={18} color="#0F172A" />
                <Text style={styles.routeValue}>
                  {(currentOrder.status === 'out_for_delivery'
                    ? routeToCustomer?.distanceText
                    : routeToRestaurant?.distanceText) || '--'}
                </Text>
                <Text style={styles.routeLabel}>Distance</Text>
              </View>
              <View style={styles.routeStat}>
                <Ionicons name="time-outline" size={18} color="#0F172A" />
                <Text style={styles.routeValue}>
                  {(currentOrder.status === 'out_for_delivery'
                    ? routeToCustomer?.durationText
                    : routeToRestaurant?.durationText) || '--'}
                </Text>
                <Text style={styles.routeLabel}>ETA</Text>
              </View>
              <View style={styles.routeStat}>
                <Ionicons name="speedometer-outline" size={18} color="#0F172A" />
                <Text style={styles.routeValue}>
                  {currentLocation?.speed
                    ? `${Math.round(currentLocation.speed * 3.6)} km/h`
                    : '0 km/h'}
                </Text>
                <Text style={styles.routeLabel}>Speed</Text>
              </View>
            </View>

            {trackingStatus?.queuedLocations > 0 && (
              <View style={styles.queueBanner}>
                <Ionicons name="cloud-upload-outline" size={16} color="#F97316" />
                <Text style={styles.queueText}>
                  {trackingStatus.queuedLocations} locations waiting for connection
                </Text>
              </View>
            )}

            {!isTracking && currentOrder.status !== 'out_for_delivery' && (
              <Text style={styles.trackingHint}>
                Mark the order as picked up to enable live tracking.
              </Text>
            )}

            <View style={styles.trackingActions}>
              {currentOrder.status === 'out_for_delivery' && (
                <TouchableOpacity
                  style={styles.actionButtonWrapper}
                  onPress={isTracking ? stopTracking : startTracking}
                  activeOpacity={0.9}
                >
                  <LinearGradient
                    colors={isTracking ? ['#F97316', '#EA580C'] : ['#16A34A', '#15803D']}
                    style={styles.actionButton}
                  >
                    <Ionicons
                      name={isTracking ? 'pause-outline' : 'play-outline'}
                      size={18}
                      color="#fff"
                    />
                    <Text style={styles.actionButtonText}>
                      {isTracking ? 'Stop Tracking' : 'Start Tracking'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => {
                  if (currentLocation && customerLocation && mapRef.current) {
                    mapRef.current.fitToCoordinates(
                      [
                        {
                          latitude: currentLocation.latitude,
                          longitude: currentLocation.longitude,
                        },
                        {
                          latitude: customerLocation.latitude,
                          longitude: customerLocation.longitude,
                        },
                      ],
                      {
                        edgePadding: { top: 80, right: 80, bottom: 80, left: 80 },
                        animated: true,
                      }
                    );
                  }
                }}
              >
                <Ionicons name="compass-outline" size={16} color="#0F172A" />
                <Text style={styles.secondaryButtonText}>Focus Route</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.infoContainer}>
        <View style={styles.infoSection}>
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={20} color="#14A800" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Delivery Address</Text>
              <Text style={styles.infoValue}>{currentOrder.deliveryAddress}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={20} color="#14A800" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Contact</Text>
              <Text style={styles.infoValue}>{currentOrder.deliveryPhone}</Text>
            </View>
          </View>
        </View>

        {currentOrder.status === 'out_for_delivery' && (
          <TouchableOpacity
            style={styles.deliverButton}
            onPress={() => handleStatusUpdate('delivered')}
          >
            <Ionicons name="checkmark-circle" size={24} color="#fff" />
            <Text style={styles.deliverButtonText}>Mark as Delivered</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
  },
  header: {
    backgroundColor: '#14A800',
    padding: 20,
    paddingTop: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 5,
  },
  headerContent: {
    flex: 1,
    marginLeft: 10,
  },
  orderId: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  statusText: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    fontWeight: '600',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  connectionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  connectionDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#fff',
  },
  mapContainer: {
    flex: 1,
    width: '100%',
  },
  map: {
    flex: 1,
  },
  mapOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
  },
  trackingCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
  },
  trackingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  trackingHeaderText: {
    flex: 1,
  },
  trackingLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  trackingSubLabel: {
    fontSize: 13,
    color: '#475569',
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 6,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  routeStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  routeStat: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  routeValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 6,
  },
  routeLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  queueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF7ED',
    padding: 10,
    borderRadius: 10,
    gap: 8,
  },
  queueText: {
    fontSize: 12,
    color: '#C2410C',
  },
  driverMarker: {
    backgroundColor: '#14A800',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },
  customerMarker: {
    backgroundColor: '#007AFF',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  infoContainer: {
    backgroundColor: '#fff',
    padding: 20,
  },
  infoSection: {
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  infoContent: {
    flex: 1,
    marginLeft: 10,
  },
  infoLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  infoValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  deliverButton: {
    backgroundColor: '#14A800',
    borderRadius: 10,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  deliverButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  restaurantMarker: {
    backgroundColor: '#F97316',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  trackingHint: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
  },
  trackingActions: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  actionButtonWrapper: {
    flex: 1,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 12,
    gap: 8,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
});

export default DriverTrackingScreen;


