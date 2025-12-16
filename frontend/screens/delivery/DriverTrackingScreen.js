import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Linking,
  ScrollView,
  Dimensions,
} from 'react-native';
import MapView, { Marker, Polyline, AnimatedRegion, PROVIDER_GOOGLE } from 'react-native-maps';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrder, updateOrderStatus } from '../../redux/slices/orderSlice';
import { updateDeliveryLocation } from '../../redux/slices/deliverySlice';
import { getMe } from '../../redux/slices/authSlice';
import { initializeSocket, getSocket } from '../../config/socket';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import locationTrackingService from '../../services/locationTrackingService';
import { getRouteBetweenPoints } from '../../services/directions';
import { decodePolyline } from '../../services/directions';
import TurnByTurnBanner from '../../components/TurnByTurnBanner';
import { SafeAreaView } from 'react-native-safe-area-context';

const MAP_HEIGHT = Dimensions.get('window').height * 0.45;
const STATUS_STEPS = ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'];

const getDeliveryProgress = (status) => {
  const index = STATUS_STEPS.indexOf(status);
  if (index === -1) return 0;
  return ((index + 1) / STATUS_STEPS.length) * 100;
};

const formatStatusLabel = (status) => {
  switch (status) {
    case 'out_for_delivery':
      return 'On the way';
    case 'ready':
      return 'Pickup ready';
    case 'delivered':
      return 'Delivered';
    case 'preparing':
      return 'Preparing';
    case 'accepted':
      return 'Accepted';
    default:
      return 'Pending';
  }
};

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
  const [routeToCustomer, setRouteToCustomer] = useState(null);
  const [routeToRestaurant, setRouteToRestaurant] = useState(null);
  const [routeWarning, setRouteWarning] = useState(null);
  const [currentInstruction, setCurrentInstruction] = useState(null);
  const mapRef = useRef(null);
  const driverAnimatedRegion = useRef(
    new AnimatedRegion({
      latitude: 28.6139,
      longitude: 77.2090,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    })
  ).current;
  const locationSyncRef = useRef(Date.now());
  const routeCacheRef = useRef({
    customerKey: null,
    restaurantKey: null,
  });

  const [userFetchAttempted, setUserFetchAttempted] = useState(false);

  const customerDetails = useMemo(() => {
    if (!currentOrder) {
      return {
        name: 'Customer',
        phone: '',
        address: 'Address not available',
      };
    }
    const userObject = typeof currentOrder.userId === 'object' ? currentOrder.userId : null;
    return {
      name: userObject?.name || currentOrder.customerName || 'Customer',
      phone: currentOrder.deliveryPhone || userObject?.phone || '',
      address:
        currentOrder.deliveryAddress ||
        currentOrder.deliveryLocation?.address ||
        userObject?.address ||
        'Address not available',
    };
  }, [currentOrder]);

  const handleCallCustomer = useCallback(() => {
    if (!customerDetails.phone) {
      Alert.alert('Unavailable', 'Customer phone number is not available yet.');
      return;
    }
    const phoneNumber = customerDetails.phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {
      Alert.alert('Error', 'Unable to initiate the phone call from this device.');
    });
  }, [customerDetails.phone]);

  const handleOpenChat = useCallback(() => {
    const customerObject = typeof currentOrder?.userId === 'object' ? currentOrder.userId : null;
    const customerId = customerObject?._id || customerObject?.id || currentOrder?.userId;
    if (!currentOrder?._id || !customerId) {
      Alert.alert('Unavailable', 'Cannot open chat for this order right now.');
      return;
    }
    
    const customerPhone = customerDetails.phone || customerObject?.phone || null;
    console.log('💬 Opening chat with customer:', { 
      customerName: customerDetails.name,
      customerPhone,
      customerImage: customerObject?.profilePicture
    });
    
    navigation.navigate('Chat', {
      orderId: currentOrder._id,
      customerName: customerDetails.name,
      customerImage: customerObject?.profilePicture || null,
      customerId,
      customerPhone,
    });
  }, [currentOrder?._id, currentOrder?.userId, customerDetails.name, customerDetails.phone, navigation]);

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
        socket.off('connect');
        socket.off('disconnect');
        socket.off('orderRouteUpdated');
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

    // Listen to server-provided route updates (emitted per-order when route changes)
    socket.on('orderRouteUpdated', (data) => {
      console.debug && console.debug('socket: orderRouteUpdated (driver)', { orderId, hasPolyline: !!data?.polyline, coordsCount: data?.coordinates?.length || 0 });
      try {
        if (!data || (data.orderId && data.orderId !== orderId)) return;

        // Server now sends only { polyline, duration, distance }. Decode polyline to coordinates.
        const route = {
          coordinates: [],
          distanceText: data.distance || null,
          durationText: data.duration || null,
          polyline: data.polyline || null,
          steps: data.steps || [],
        };

        if (Array.isArray(data.coordinates) && data.coordinates.length) {
          route.coordinates = data.coordinates.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
        } else if (data.polyline) {
          try {
            route.coordinates = decodePolyline(data.polyline);
          } catch (err) {
            // leave coordinates empty if decode fails
          }
        
        }

        // If order is out_for_delivery we consider this driver->customer route
        if (currentOrder?.status === 'out_for_delivery') {
          const isRealRoute = (route.polyline && route.polyline.length) || (route.coordinates && route.coordinates.length > 2);
          if (isRealRoute) {
            setRouteToCustomer(route);
            setRouteWarning(data.warning || null);
            // Auto-fit map to route for better driver experience
            if (mapRef.current && route.coordinates?.length > 2) {
              try {
                mapRef.current.fitToCoordinates(route.coordinates, {
                  edgePadding: { top: 80, right: 60, bottom: 200, left: 60 },
                  animated: true,
                });
              } catch (e) {
                // Ignore if map not ready
              }
            }
          }
        } else {
          // otherwise it's driver->restaurant route
          const isRealRoute = (route.polyline && route.polyline.length) || (route.coordinates && route.coordinates.length > 2);
          if (isRealRoute) {
            setRouteToRestaurant(route);
            setRouteWarning(data.warning || null);
            if (mapRef.current && route.coordinates?.length > 2) {
              try {
                mapRef.current.fitToCoordinates(route.coordinates, {
                  edgePadding: { top: 80, right: 60, bottom: 200, left: 60 },
                  animated: true,
                });
              } catch (e) {}
            }
          }
        }
      } catch (err) {
        console.warn('Failed to process orderRouteUpdated:', err);
      }
    });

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
          if (!isTracking) {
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
  };

  useEffect(() => {
    if (!currentLocation) {
      return;
    }

    driverAnimatedRegion.timing({
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      duration: 1000,
      useNativeDriver: false,
    }).start();

    // Update current instruction based on location
    if (currentLocation && routeToCustomer?.steps?.length) {
      const activeRoute = currentOrder?.status === 'out_for_delivery' ? routeToCustomer : routeToRestaurant;
      if (activeRoute?.steps?.length) {
        // Find the closest step to current location
        let closestStep = activeRoute.steps[0];
        let minDistance = Infinity;

        activeRoute.steps.forEach((step) => {
          if (step.startLocation) {
            const distance = Math.sqrt(
              Math.pow(currentLocation.latitude - step.startLocation.latitude, 2) +
              Math.pow(currentLocation.longitude - step.startLocation.longitude, 2)
            );
            if (distance < minDistance) {
              minDistance = distance;
              closestStep = step;
            }
          }
        });

        if (closestStep && minDistance < 0.01) { // Within ~1km
          setCurrentInstruction({
            instruction: closestStep.instruction || 'Continue straight',
            distance: closestStep.distance || '',
          });
        }
      }
    }
  }, [currentLocation?.latitude, currentLocation?.longitude, driverAnimatedRegion, routeToCustomer, routeToRestaurant, currentOrder?.status]);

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
        // Avoid straight-line fallback (route.coordinates may be a simple two-point line)
        const isRealRoute = (route.polyline && route.polyline.length) || (Array.isArray(route.coordinates) && route.coordinates.length > 2);
        if (isRealRoute) setRouteToCustomer(route);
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
        const isRealRoute = (route.polyline && route.polyline.length) || (Array.isArray(route.coordinates) && route.coordinates.length > 2);
        if (isRealRoute) setRouteToRestaurant(route);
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

  // Confirmation functions
  const confirmStartTracking = () => {
    if (isTracking) {
      Alert.alert('Tracking Active', 'Tracking is already active.');
      return;
    }
    Alert.alert('Start Tracking', 'Begin sharing your live location with the customer?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start', onPress: startTracking },
    ]);
  };

  const confirmStopTracking = () => {
    if (!isTracking) {
      Alert.alert('Tracking Inactive', 'Tracking is already stopped.');
      return;
    }
    Alert.alert('Stop Tracking', 'Stop sharing your live location for this order?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop', style: 'destructive', onPress: stopTracking },
    ]);
  };

  const confirmMarkDelivered = () => {
    Alert.alert('Confirm Delivery', 'Are you sure you want to mark this order as delivered?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, delivered', onPress: () => handleStatusUpdate('delivered') },
    ]);
  };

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

  const activeRoute = currentOrder?.status === 'out_for_delivery' ? routeToCustomer : routeToRestaurant;
  const etaText = activeRoute?.durationText || '--';
  const distanceText = activeRoute?.distanceText || '--';
  const speedKmh = Number.isFinite(currentLocation?.speed)
    ? Math.max(0, Math.round(currentLocation.speed * 3.6))
    : 0;
  const speedText = `${speedKmh} km/h`;
  const canTrack = currentOrder?.status === 'out_for_delivery';
  const canFocusRoute = Boolean(currentLocation && customerLocation);
  const deliveryProgress = getDeliveryProgress(currentOrder?.status);
  const statusLabel = formatStatusLabel(currentOrder?.status);

  const handleFocusRoute = useCallback(() => {
    if (!canFocusRoute || !mapRef.current) {
      Alert.alert('Unavailable', 'Location data not ready to focus on route yet.');
      return;
    }
    mapRef.current.fitToCoordinates(
      [
        { latitude: currentLocation?.latitude || 0, longitude: currentLocation?.longitude || 0 },
        { latitude: customerLocation?.latitude || 0, longitude: customerLocation?.longitude || 0 },
      ],
      { edgePadding: { top: 80, right: 60, bottom: 200, left: 60 }, animated: true }
    );
  }, [canFocusRoute, currentLocation?.latitude, currentLocation?.longitude, customerLocation?.latitude, customerLocation?.longitude]);

  // Guard states after hooks to avoid changing hook order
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
        {!initialized && <Text style={styles.loadingText}>Initializing...</Text>}
        {initialized && loading && <Text style={styles.loadingText}>Loading order data...</Text>}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeContainer}>
      <LinearGradient
        colors={['#14a800', '#14a800']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.orderId}>Order #{currentOrder._id.slice(-6)}</Text>
          <Text style={styles.headerSubtext}>Delivering to {customerDetails.name}</Text>
        </View>
        <View style={styles.headerStatus}>
          <View
            style={[
              styles.connectionDot,
              socketConnected ? styles.connectionDotLive : styles.connectionDotPaused,
            ]}
          />
          <Text style={styles.headerStatusText}>{socketConnected ? 'Live' : 'Online'}</Text>
        </View>
      </LinearGradient>

      {routeWarning && (
        <View style={styles.routeWarningBar}>
          <Text style={styles.routeWarningText}>{routeWarning}</Text>
        </View>
      )}

      <View style={styles.mapWrapper}>
        <MapView
          provider={PROVIDER_GOOGLE}
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          showsUserLocation={false}
        >
          {currentLocation && (
            <Marker.Animated
              coordinate={driverAnimatedRegion}
              title="Your Location"
              description="Driver"
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View
                style={[
                  styles.driverMarker,
                  { transform: [{ rotate: `${Number(currentLocation?.heading || 0)}deg` }] },
                ]}
              >
                <Ionicons name="navigate" size={20} color="#fff" />
              </View>
            </Marker.Animated>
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
              pinColor="#14a800"
            >
              <View style={styles.customerMarker}>
                <Ionicons name="location" size={20} color="#fff" />
              </View>
            </Marker>
          )}
          {/* Route from driver to customer (only when tracking is active and order is out for delivery) */}
          {routeToRestaurant?.coordinates?.length > 2 &&
            currentOrder.status !== 'out_for_delivery' && (
              <Polyline
                coordinates={routeToRestaurant.coordinates}
                strokeColor="#F97316"
                strokeWidth={5}
              />
            )}

          {routeToCustomer?.coordinates?.length > 2 &&
            currentOrder.status === 'out_for_delivery' && (
              <Polyline
                coordinates={routeToCustomer.coordinates}
                strokeColor="#14A800"
                strokeWidth={5}
              />
            )}
        </MapView>
        {isTracking && currentInstruction && (
          <View style={styles.bannerWrapper}>
            <TurnByTurnBanner
              instruction={currentInstruction.instruction}
              distance={currentInstruction.distance}
              isVisible
            />
          </View>
        )}
      </View>

      <ScrollView
        style={styles.cardScroll}
        contentContainerStyle={styles.cardScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Live Controls</Text>
            <View
              style={[
                styles.statusChip,
                isTracking ? styles.statusChipLive : styles.statusChipPaused,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  isTracking ? { backgroundColor: '#14A800' } : { backgroundColor: '#F97316' },
                ]}
              />
              <Text style={styles.statusChipText}>{isTracking ? 'Tracking' : 'Paused'}</Text>
            </View>
          </View>
          <View style={styles.controlRow}>
            <TouchableOpacity
              style={[styles.primaryControl, !canTrack && styles.controlDisabled]}
              onPress={isTracking ? confirmStopTracking : confirmStartTracking}
            >
              <Ionicons name={isTracking ? 'stop-circle' : 'play'} size={22} color="#fff" />
              <Text style={styles.primaryControlText}>
                {isTracking ? 'Stop Tracking' : 'Start Tracking'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryControl, !canFocusRoute && styles.controlDisabled]}
              onPress={handleFocusRoute}
            >
              <Ionicons name="locate" size={18} color="#0F172A" />
              <Text style={styles.secondaryControlText}>Focus route</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Route insights</Text>
          </View>
          <View style={styles.metricRow}>
            <View style={styles.metricItem}>
              <Ionicons name="map-outline" size={18} color="#0F172A" />
              <Text style={styles.metricValue}>{distanceText}</Text>
              <Text style={styles.metricLabel}>Distance</Text>
            </View>
            <View style={styles.metricItem}>
              <Ionicons name="time-outline" size={18} color="#0F172A" />
              <Text style={styles.metricValue}>{etaText}</Text>
              <Text style={styles.metricLabel}>ETA</Text>
            </View>
            <View style={styles.metricItem}>
              <Ionicons name="speedometer-outline" size={18} color="#0F172A" />
              <Text style={styles.metricValue}>{speedText}</Text>
              <Text style={styles.metricLabel}>Speed</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Customer</Text>
            
          </View>
          <View style={styles.customerRow}>
            <View style={styles.customerAvatar}>
              <Ionicons name="person" size={26} color="#14a800" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{customerDetails.name}</Text>
              {customerDetails.phone ? (
                <Text style={styles.customerPhone}>{customerDetails.phone}</Text>
              ) : (
                <Text style={styles.customerPhoneMuted}>Phone not available</Text>
              )}
            </View>
            <View style={styles.contactActions}>
              <TouchableOpacity style={styles.callButton} onPress={handleCallCustomer}>
                <Ionicons name="call" size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.chatButton} onPress={handleOpenChat}>
                <Ionicons name="chatbubble-ellipses" size={18} color="#14a800" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Delivery address</Text>
          </View>
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={20} color="#14A800" />
            <Text style={styles.addressText}>{customerDetails.address}</Text>
          </View>
          {customerDetails.phone ? (
            <View style={styles.addressRow}>
              <Ionicons name="call-outline" size={20} color="#14A800" />
              <Text style={styles.addressText}>{customerDetails.phone}</Text>
            </View>
          ) : null}
          {currentOrder?.notes ? (
            <View style={styles.notesContainer}>
              <Text style={styles.notesLabel}>Order notes</Text>
              <Text style={styles.notesValue}>{currentOrder.notes}</Text>
            </View>
          ) : null}
          {currentOrder.status === 'out_for_delivery' && (
            <TouchableOpacity style={styles.deliverButton} onPress={confirmMarkDelivered}>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.deliverButtonText}>Mark as delivered</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#14a800',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerContent: {
    flex: 1,
    marginLeft: 16,
  },
  orderId: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  headerSubtext: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 4,
  },
  headerStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#14a800',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  headerStatusText: {
    color: '#fff',
    fontWeight: '600',
  },
  routeWarningBar: {
    backgroundColor: '#FDE68A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  routeWarningText: {
    color: '#92400E',
    fontWeight: '600',
    fontSize: 13,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  connectionDotLive: {
    backgroundColor: '#14a800',
  },
  connectionDotPaused: {
    backgroundColor: '#F97316',
  },
  mapWrapper: {
    marginTop: 2,
    marginHorizontal: 1,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#14a800',
    shadowColor: '#14a800',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 8,
  },
  map: {
    width: '100%',
    height: MAP_HEIGHT,
  },
  bannerWrapper: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
  },
  cardScroll: {
   marginBottom:10,
  },
  cardScrollContent: {
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#14a800',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusChipLive: {
    backgroundColor: '#E3FFF0',
  },
  statusChipPaused: {
    backgroundColor: '#FFEFE6',
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  controlRow: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryControl: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    backgroundColor: '#14A800',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#14A800',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryControlText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryControl: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5F5',
    backgroundColor: '#fff',
  },
  secondaryControlText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  controlDisabled: {
    opacity: 0.4,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 6,
  },
  metricLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  progressWrapper: {
    marginTop: 16,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#14A800',
    borderRadius: 999,
  },
  progressLabel: {
    marginTop: 6,
    fontSize: 12,
    color: '#475569',
    textAlign: 'right',
  },
  customerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF4CC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  customerBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  customerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
  },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  customerPhone: {
    fontSize: 13,
    color: '#0F172A',
    marginTop: 4,
  },
  customerPhoneMuted: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
  },
  contactActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  callButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#14a800',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#14A800',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  chatButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C8F2DA',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 6,
  },
  addressText: {
    flex: 1,
    color: '#475569',
    fontSize: 14,
    lineHeight: 20,
  },
  notesContainer: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  notesValue: {
    fontSize: 14,
    color: '#0F172A',
    lineHeight: 20,
  },
  deliverButton: {
    marginTop: 14,
    backgroundColor: '#14A800',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  deliverButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  driverMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  customerMarker: {
    backgroundColor: '#0EA5E9',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  restaurantMarker: {
    backgroundColor: '#F97316',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
});

export default DriverTrackingScreen;


