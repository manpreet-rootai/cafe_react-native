import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Platform,
  TextInput,
} from 'react-native';
import MapView, { Marker, Polyline, AnimatedRegion } from 'react-native-maps';
import { PROVIDER_GOOGLE } from 'react-native-maps';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrder, submitOrderRating } from '../../redux/slices/orderSlice';
import { getMe } from '../../redux/slices/authSlice';
import { initializeSocket, getSocket } from '../../config/socket';
// decodePolyline moved to server + @mapbox/polyline for socket updates, keep local helper in services for direct calls
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { CustomModal, ActionButton } from '../../components/Modal';
import api from '../../config/api';
import { getRouteBetweenPoints, decodePolyline } from '../../services/directions';
import DeliveryStatusCard from '../../components/DeliveryStatusCard';
import DeliveryPartnerCard from '../../components/DeliveryPartnerCard';
import DeliveryAddressCard from '../../components/DeliveryAddressCard';

const OrderTrackingScreen = ({ route, navigation }) => {
  // Safe navigation params access
  const orderId = route?.params?.orderId || null;
  const dispatch = useDispatch();
  const { currentOrder, loading } = useSelector((state) => state.orders);
  const { user, initialized } = useSelector((state) => state.auth);
  const [driverLocation, setDriverLocation] = useState(null);
  const [customerLocation, setCustomerLocation] = useState(null);
  const [restaurantLocation, setRestaurantLocation] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [hasArrivedNotificationSent, setHasArrivedNotificationSent] = useState(false);
  const mapRef = useRef(null);
  const locationSubscription = useRef(null);
  const isDeliveryPartner = user?.role === 'delivery_partner';
  const [userFetchAttempted, setUserFetchAttempted] = useState(false);
  const [userFetchError, setUserFetchError] = useState(null);
  const assignedPartner =
    currentOrder?.deliveryPartnerId && typeof currentOrder.deliveryPartnerId === 'object'
      ? currentOrder.deliveryPartnerId
      : null;
  useEffect(() => {
    if (
      !isDeliveryPartner &&
      !driverLocation &&
      currentOrder?.deliveryPartnerId?.deliveryInfo?.currentLatitude !== undefined &&
      currentOrder?.deliveryPartnerId?.deliveryInfo?.currentLongitude !== undefined
    ) {
      setDriverLocation({
        latitude: currentOrder?.deliveryPartnerId?.deliveryInfo?.currentLatitude || 0,
        longitude: currentOrder?.deliveryPartnerId?.deliveryInfo?.currentLongitude || 0,
        heading: 0,
        speed: 0,
      });
    }
  }, [currentOrder, driverLocation, isDeliveryPartner]);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [foodRatingValue, setFoodRatingValue] = useState(0);
  const [deliveryRatingValue, setDeliveryRatingValue] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const driverAnimatedRegion = useRef(
    new AnimatedRegion({
      latitude: 28.6139,
      longitude: 77.2090,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    })
  ).current;
  const [path, setPath] = useState([]);
  const [routeWarning, setRouteWarning] = useState(null);
  const [eta, setEta] = useState('');
  const [distance, setDistance] = useState('');
  const pathCacheRef = useRef(null);

  // Memoize driver location updates to prevent unnecessary re-renders
  useEffect(() => {
    if (driverLocation && driverAnimatedRegion && driverLocation.latitude && driverLocation.longitude) {
      // Smooth animation based on speed - faster movement = shorter duration
      const speed = driverLocation.speed || 0;
      const baseDuration = 1500;
      // Adjust duration based on speed (faster = shorter duration for smoother animation)
      const duration = speed > 5 ? Math.max(800, baseDuration - (speed * 50)) : baseDuration;
      
      // Only update if location actually changed (prevent unnecessary animations)
      const currentLat = driverAnimatedRegion.latitude;
      const currentLon = driverAnimatedRegion.longitude;
      const latDiff = Math.abs(currentLat - driverLocation.latitude);
      const lonDiff = Math.abs(currentLon - driverLocation.longitude);
      
      // Only animate if location changed significantly (more than 0.0001 degrees)
      if (latDiff > 0.0001 || lonDiff > 0.0001) {
      driverAnimatedRegion.timing({
        latitude: driverLocation.latitude,
        longitude: driverLocation.longitude,
        duration: duration,
        useNativeDriver: false,
      }).start();

        // Update map region to follow driver smoothly (only for customers)
      if (mapRef.current && !isDeliveryPartner) {
        mapRef.current.animateToRegion({
          latitude: driverLocation.latitude,
          longitude: driverLocation.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }, duration);
      }
    }
    }
  }, [driverLocation?.latitude, driverLocation?.longitude, driverAnimatedRegion, isDeliveryPartner]);

  // Early return if orderId is missing
  if (!orderId) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
        <Text style={styles.loadingText}>Invalid order ID</Text>
      </View>
    );
  }

  useEffect(() => {
    // Wait for auth to be initialized
    if (!orderId || !initialized) {
      console.log('⏳ Waiting for auth initialization...', { orderId, initialized });
      return;
    }

    // Try to fetch user if not loaded (only once, with retry)
    if (!user?._id && !userFetchAttempted) {
      console.log('⏳ User not loaded, fetching user data...');
      setUserFetchAttempted(true);
      
      dispatch(getMe())
        .unwrap()
        .then((userData) => {
          console.log('✅ User data loaded:', userData?._id);
          setUserFetchError(null);
        })
        .catch((err) => {
          console.warn('❌ Failed to fetch user data:', err);
          setUserFetchError(err);
          // Retry after 3 seconds if failed
          setTimeout(() => {
            if (!user?._id) {
              console.log('🔄 Retrying user data fetch...');
              dispatch(getMe())
                .unwrap()
                .catch((retryErr) => {
                  console.warn('❌ Retry failed:', retryErr);
                });
            }
          }, 3000);
        });
    }

    // Initialize tracking even if user._id is not available yet
    // We can use orderId and token for socket connection
    const init = async () => {
      try {
        // Fetch order first (doesn't require user._id)
        await dispatch(fetchOrder(orderId));
        
        // Initialize socket connection (can work without user._id initially)
        await initializeSocketConnection();
        
        // Request location permission (doesn't require user._id)
      } catch (error) {
        console.error('Error initializing order tracking:', error);
      }
    };

    // Don't wait for user._id - initialize with what we have
    // User._id will be used when available for socket room joining
    init();

    return () => {
      stopTracking();
      const socket = getSocket();
      if (socket) {
        socket.off('updateDriverLocation');
        socket.off('partner_location_update');
        socket.off('orderRouteUpdated');
        socket.off('connect');
        socket.off('disconnect');
      }
    };
  }, [orderId, initialized, dispatch, isDeliveryPartner]);

  // Separate effect to join socket room when user._id becomes available
  useEffect(() => {
    if (user?._id && socketConnected && orderId) {
      const socket = getSocket();
      if (socket && socket.connected) {
        const role = isDeliveryPartner ? 'driver' : 'customer';
        console.log(`📡 User ID available, joining order room as ${role}:`, { userId: user._id, orderId });
        socket.emit('joinOrderRoom', {
          role,
          userId: user._id,
          orderId,
        });
      }
    }
  }, [user?._id, socketConnected, orderId, isDeliveryPartner]);

  useEffect(() => {
    if (currentOrder && isDeliveryPartner) {
      // Get restaurant location from vendor
      if (currentOrder.vendorId?.vendorInfo) {
        const vendor = currentOrder.vendorId;
        if (vendor.vendorInfo?.latitude && vendor.vendorInfo?.longitude) {
          setRestaurantLocation({
            latitude: vendor.vendorInfo.latitude,
            longitude: vendor.vendorInfo.longitude,
          });
        }
      }
      // Get customer location from order user
      if (currentOrder?.userId) {
        const userId = typeof currentOrder.userId === 'object' 
          ? currentOrder.userId 
          : { _id: currentOrder.userId };
        if (userId?.latitude && userId?.longitude) {
          setCustomerLocation({
            latitude: userId.latitude,
            longitude: userId.longitude,
          });
        }
      }
    }
  }, [currentOrder, isDeliveryPartner]);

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

  // Auto-start tracking when socket connects and we have all required data
  useEffect(() => {
    if (
      isDeliveryPartner &&
      socketConnected &&
      currentOrder &&
      currentOrder.status === 'out_for_delivery' &&
      user?._id &&
      orderId &&
      !isTracking
    ) {
      console.log('🚀 Auto-starting tracking for delivery partner', {
        socketConnected,
        hasOrder: !!currentOrder,
        userId: user?._id,
        orderId,
        isTracking
      });
      // Small delay to ensure everything is ready
      const timer = setTimeout(() => {
        startDeliveryTracking();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [socketConnected, currentOrder, user, orderId, isDeliveryPartner, isTracking]);

  // Ensure customer joins room when order status changes to out_for_delivery
  useEffect(() => {
    if (
      !isDeliveryPartner &&
      socketConnected &&
      currentOrder &&
      currentOrder.status === 'out_for_delivery' &&
      user?._id &&
      orderId
    ) {
      const socket = getSocket();
      if (socket && socket.connected) {
        console.log('📡 Re-joining order room as customer for live tracking');
        socket.emit('joinOrderRoom', {
          role: 'customer',
          userId: user?._id,
          orderId,
        });
      }
    }
  }, [socketConnected, currentOrder?.status, user, orderId, isDeliveryPartner]);

  useEffect(() => {
    if (
      !isDeliveryPartner &&
      currentOrder &&
      currentOrder.status === 'delivered' &&
      !currentOrder.ratings?.ratedAt
    ) {
      setRatingModalVisible(true);
    }
  }, [currentOrder, isDeliveryPartner]);

  // Fetch route for customer view (driver -> customer)
  useEffect(() => {
    if (
      isDeliveryPartner ||
      currentOrder?.status !== 'out_for_delivery' ||
      !driverLocation ||
      !customerLocation
    ) {
      return;
    }

    let isCancelled = false;
    const origin = {
      latitude: driverLocation.latitude,
      longitude: driverLocation.longitude,
    };
    const destination = {
      latitude: customerLocation.latitude,
      longitude: customerLocation.longitude,
    };
    const key = `${origin.latitude.toFixed(4)}-${origin.longitude.toFixed(4)}-${destination.latitude.toFixed(
      4
    )}-${destination.longitude.toFixed(4)}`;

    if (pathCacheRef.current === key && path?.length) {
      return;
    }

    pathCacheRef.current = key;

    const fetchRoute = async () => {
      const route = await getRouteBetweenPoints(origin, destination);
      if (!isCancelled && route) {
        // prefer encoded polyline from route, otherwise use coordinates if it's a real route (len > 2)
            if (route.polyline) {
          try {
            const decoded = decodePolyline(route.polyline);
            const coords = decoded.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
            setPath(coords);
          } catch (e) {
            // fall back to coordinates if polyline decode fails
            if (route.coordinates) setPath(route.coordinates || []);
          }
        } else if (route.coordinates && route.coordinates.length > 2) {
          setPath(route.coordinates || []);
        }
        setEta(route.duration || route.durationText || '');
        setDistance(route.distance || route.distanceText || '');
      }
    };

    fetchRoute();

    return () => {
      isCancelled = true;
    };
  }, [
    isDeliveryPartner,
    currentOrder?.status,
    driverLocation?.latitude,
    driverLocation?.longitude,
    customerLocation?.latitude,
    customerLocation?.longitude,
  ]);

  const initializeSocketConnection = () => {
    return new Promise((resolve) => {
      const socket = initializeSocket();
      
      if (!socket) {
        console.error('❌ Failed to initialize socket');
        resolve();
        return;
      }

      const attachListeners = () => {
        socket.on('connect', () => {
          setSocketConnected(true);
          console.log('✅ Socket connected for order tracking');
          
          // Join order room immediately after connection
          if (user?._id && orderId) {
            const role = isDeliveryPartner ? 'driver' : 'customer';
            console.log(`📡 Joining order room as ${role}:`, { userId: user?._id, orderId });
            socket.emit('joinOrderRoom', {
              role,
              userId: user?._id,
              orderId,
            });
          }
        });

        socket.on('disconnect', () => {
          setSocketConnected(false);
          console.log('❌ Socket disconnected');
        });

        socket.on('connect_error', (error) => {
          console.error('❌ Socket connection error:', error);
          setSocketConnected(false);
        });

        if (!isDeliveryPartner) {
          const handleDriverUpdate = (data) => {
            // Safe validation of socket data
            if (!data || !data.orderId || data.orderId !== orderId || !data.location) {
              console.warn('⚠️ Invalid driver location data received:', data);
              return;
            }

            const { latitude, longitude, heading, speed } = data.location;
            
            // Validate location coordinates
            if (typeof latitude !== 'number' || typeof longitude !== 'number' ||
                isNaN(latitude) || isNaN(longitude) ||
                latitude < -90 || latitude > 90 ||
                longitude < -180 || longitude > 180) {
              console.warn('⚠️ Invalid location coordinates:', { latitude, longitude });
              return;
            }

              console.log('🚴 Driver location update received:', {
              latitude: latitude,
              longitude: longitude,
              speed: speed || 0,
              });

                const newDriverLocation = {
              latitude,
              longitude,
              heading: heading || 0,
              speed: speed || 0,
                };

                setDriverLocation(newDriverLocation);

            // Smooth map update without full re-render
                if (mapRef.current) {
                mapRef.current.animateToRegion(
                  {
                    latitude: newDriverLocation.latitude,
                    longitude: newDriverLocation.longitude,
                    latitudeDelta: 0.01,
                    longitudeDelta: 0.01,
                  },
                  1000
                );
              }
          };

          socket.on('updateDriverLocation', handleDriverUpdate);
          
          // Listen to partner_location_update event (new WebSocket event)
          socket.on('partner_location_update', (data) => {
            if (!data || !data.orderId || data.orderId !== orderId) {
              return;
            }
            
            const { latitude, longitude } = data;
            
            if (typeof latitude !== 'number' || typeof longitude !== 'number' ||
                isNaN(latitude) || isNaN(longitude) ||
                latitude < -90 || latitude > 90 ||
                longitude < -180 || longitude > 180) {
              return;
            }
            
            const newDriverLocation = {
              latitude,
              longitude,
              heading: 0,
              speed: 0,
            };
            
            setDriverLocation(newDriverLocation);
            
            if (mapRef.current) {
              mapRef.current.animateToRegion(
                {
                  latitude: newDriverLocation.latitude,
                  longitude: newDriverLocation.longitude,
                  latitudeDelta: 0.01,
                  longitudeDelta: 0.01,
                },
                1000
              );
            }
          });

          if (user?._id) {
            socket.on(`orderArrived:${user._id}`, (data) => {
              if (data?.orderId === orderId) {
              Alert.alert('Order Arrived!', 'Your order has arrived at your location.');
            }
          });

            socket.on(`orderDelivered:${user._id}`, (data) => {
              if (data?.orderId === orderId) {
              Alert.alert('Order Delivered!', 'Your order has been delivered. Thank you!');
            }
          });
          }
        }

        // Listen for server-sent route updates for this order
        socket.on('orderRouteUpdated', (data) => {
          console.debug && console.debug('socket: orderRouteUpdated (customer)', { orderId, hasPolyline: !!data?.polyline, coordsCount: data?.coordinates?.length || 0 });
          try {
            if (!data) return;

            // Prefer coordinates array if server included them, otherwise decode polyline
            let pathCoords = [];
            if (Array.isArray(data.coordinates) && data.coordinates.length) {
              pathCoords = data.coordinates.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
            } else if (data.polyline) {
              const decoded = decodePolyline(data.polyline || '');
              pathCoords = decoded.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
            }

            // update driver location if provided
            if (data.driverLoc && data.driverLoc.latitude && data.driverLoc.longitude) {
              setDriverLocation({
                latitude: data.driverLoc.latitude,
                longitude: data.driverLoc.longitude,
                heading: data.driverLoc.heading || 0,
                speed: data.driverLoc.speed || 0,
              });
            }

            if (pathCoords.length) {
              setPath(pathCoords);
              if (mapRef.current && pathCoords.length > 2) {
                mapRef.current.fitToCoordinates(pathCoords, {
                  edgePadding: { top: 80, right: 80, bottom: 80, left: 80 },
                  animated: true,
                });
              }
            }

            setEta(data.duration || '');
            setDistance(data.distance || '');
            setRouteWarning(data.warning || null);
          } catch (err) {
            console.warn('Failed to handle orderRouteUpdated on customer screen:', err.message);
          }
        });

        // Support alternate driver-route update event names that may include polyline
        socket.on('driver-location-update', (data) => {
          console.debug && console.debug('socket: driver-location-update (customer)', { orderId, hasPolyline: !!data?.polyline, coordsCount: data?.coordinates?.length || 0 });
          try {
            if (!data || (data.orderId && data.orderId !== orderId)) return;

            // Update ETA/distance if provided
            if (data.duration) setEta(data.duration);
            if (data.distance) setDistance(data.distance);
            setRouteWarning(data.warning || null);

            // Update driver location if provided
            if (data.driverLoc || data.location) {
              const dl = data.driverLoc || data.location;
              if (dl && typeof dl.latitude === 'number' && typeof dl.longitude === 'number') {
                setDriverLocation({
                  latitude: dl.latitude,
                  longitude: dl.longitude,
                  heading: dl.heading || 0,
                  speed: dl.speed || 0,
                });
              }
            }

            // Polyline or coordinates might be present directly
            let pathCoords = [];
            if (Array.isArray(data.coordinates) && data.coordinates.length) {
              pathCoords = data.coordinates.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
            } else {
              const poly = data.polyline || data.route?.polyline || '';
              if (poly) {
                const decoded = decodePolyline(poly);
                pathCoords = decoded.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
              }
            }
            if (pathCoords.length) {
              setPath(pathCoords);
              // Fit map to route if it's a valid path
              if (mapRef.current && pathCoords.length > 2) {
                try {
                  mapRef.current.fitToCoordinates(pathCoords, { edgePadding: { top: 100, right: 80, bottom: 100, left: 80 }, animated: true });
                } catch (e) {
                  // ignore
                }
              }
            }
          } catch (err) {
            console.warn('Failed to handle driver-location-update on customer screen:', err.message);
          }
        });

        socket.on('orderStatusUpdate', (data) => {
          if (data?.orderId === orderId) {
            console.log('📦 Order status updated, refreshing order data');
            dispatch(fetchOrder(orderId));
          }
        });
      };

      if (socket?.connected) {
        console.log('✅ Socket already connected, attaching listeners');
        attachListeners();
        resolve();
      } else {
        console.log('⏳ Waiting for socket connection...');
        socket.once('connect', () => {
          console.log('✅ Socket connected, attaching listeners');
          attachListeners();
          resolve();
        });
      }
    });
  };

  const startDeliveryTracking = async () => {
    if (isTracking || !isDeliveryPartner) {
      console.log('Tracking already active or not delivery partner', { isTracking, isDeliveryPartner });
      return;
    }

    console.log('Starting delivery tracking...');

    // Try to fetch user if not available, but don't block tracking
    if (!user?._id && !userFetchAttempted) {
      console.log('⚠️ User not loaded, fetching...');
      setUserFetchAttempted(true);
      dispatch(getMe())
        .unwrap()
        .catch((err) => {
          console.warn('Failed to fetch user:', err);
          // Continue anyway - we can start tracking and user._id will be used when available
        });
    }

    // Don't block on user._id - we can start tracking and update user._id later
    // The socket will work once user._id is available

    if (!orderId) {
      Alert.alert('Error', 'Order ID is missing. Please go back and try again.');
      return;
    }

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Location permission is required to track deliveries');
      return;
    }

    const socket = getSocket();
    if (!socket || !socket.connected) {
      console.log('Socket not connected, waiting...');
      // Wait a bit and try again
      setTimeout(() => {
        if (getSocket()?.connected && user?._id && orderId) {
          startDeliveryTracking();
        }
      }, 1000);
      return;
    }

    try {
      setIsTracking(true);
      console.log('Location tracking started');

      locationSubscription.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 10,
          timeInterval: 2000, // Update every 2 seconds for more frequent updates
        },
        (location) => {
          const { latitude, longitude, heading, speed } = location.coords;
          
          const newLocation = {
            latitude,
            longitude,
            heading: heading || 0,
            speed: speed || 0,
          };
          
          setCurrentLocation(newLocation);

          // Send location to backend via socket
          if (socket && socket.connected && user?._id && orderId) {
            const payload = {
              driverId: user._id,
              orderId: orderId,
              latitude,
              longitude,
              heading: heading || 0,
              speed: speed || 0,
            };
            socket.emit('driverLocation', payload);
            socket.emit('update_delivery_location', payload);
            console.log('📍 Location sent to server:', {
              latitude: latitude.toFixed(6),
              longitude: longitude.toFixed(6),
              speed: speed || 0,
            });
          } else if (!user?._id) {
            console.warn('⚠️ Waiting for user._id to send location');
            // Retry getMe if we don't have user._id
            if (!userFetchAttempted) {
              setUserFetchAttempted(true);
              dispatch(getMe())
                .unwrap()
                .catch((err) => console.warn('Failed to fetch user:', err));
            }
          } else {
            console.warn('⚠️ Socket not connected, cannot send location');
          }

          // Check if delivery partner reached customer location (within 100 meters)
          if (customerLocation && !hasArrivedNotificationSent && currentOrder?.status === 'out_for_delivery') {
            const distance = calculateDistance(
              latitude,
              longitude,
              customerLocation.latitude,
              customerLocation.longitude
            );
            
            if (distance <= 0.1) { // 100 meters
              sendArrivalNotification();
              setHasArrivedNotificationSent(true);
            }
          }

          // Update map to follow delivery partner
          if (mapRef.current) {
            mapRef.current.animateToRegion({
              latitude,
              longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }, 1000);
          }
        }
      );
    } catch (error) {
      console.error('Error starting location tracking:', error);
      setIsTracking(false);
      Alert.alert('Error', 'Failed to start location tracking');
    }
  };

  const stopTracking = () => {
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
    setIsTracking(false);
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const sendArrivalNotification = async () => {
    try {
      const socket = getSocket();
      if (socket && orderId && currentOrder) {
        const userId = currentOrder?.userId?._id || currentOrder?.userId;
        if (userId) {
        socket.emit('orderArrived', {
          orderId,
            userId,
        });
        }
      }
      // Also send via API
      if (orderId) {
      await api.post(`/orders/${orderId}/arrived-notification`);
      }
    } catch (error) {
      console.error('Error sending arrival notification:', error);
    }
  };

  const handleSubmitRating = async () => {
    if (!foodRatingValue && !deliveryRatingValue) {
      Alert.alert('Rate order', 'Please rate the food or the delivery.');
      return;
    }
    try {
      setSubmittingRating(true);
      await dispatch(
        submitOrderRating({
          orderId,
          foodRating: foodRatingValue,
          deliveryRating: deliveryRatingValue,
          comment: ratingComment,
        })
      ).unwrap();
      setRatingModalVisible(false);
      Alert.alert('Thank you!', 'Your ratings have been submitted.');
    } catch (error) {
      Alert.alert('Error', error || 'Unable to submit rating');
    } finally {
      setSubmittingRating(false);
    }
  };

  const RatingSelector = ({ value, onSelect }) => (
    <View style={styles.ratingSelectorRow}>
      {[1, 2, 3, 4, 5].map((score) => (
        <TouchableOpacity key={score} onPress={() => onSelect(score)}>
          <Ionicons
            name={value >= score ? 'star' : 'star-outline'}
            size={28}
            color="#FFB703"
          />
        </TouchableOpacity>
      ))}
    </View>
  );

  // Show loading only if order is loading or auth not initialized
  // Don't block on user._id - we can work without it initially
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
        {userFetchError && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>⚠️ User data loading failed</Text>
            <Text style={styles.errorSubtext}>Tracking will work with limited features</Text>
          </View>
        )}
      </View>
    );
  }

  const statusSteps = [
    { key: 'pending', label: 'Pending' },
    { key: 'accepted', label: 'Accepted' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'ready', label: 'Ready' },
    { key: 'out_for_delivery', label: 'Out for Delivery' },
    { key: 'delivered', label: 'Delivered' },
  ];

  const currentStepIndex = statusSteps.findIndex(
    (step) => step.key === (currentOrder?.status || 'pending')
  );

  // Calculate progress for progress bar (0-100)
  const calculateProgress = () => {
    if (!currentOrder) return 0;
    const statusSteps = ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'];
    const currentIndex = statusSteps.indexOf(currentOrder.status);
    if (currentIndex === -1) return 0;
    return ((currentIndex + 1) / statusSteps.length) * 100;
  };

  // Determine what to show on map based on role and order status
  const getTargetLocation = () => {
    if (isDeliveryPartner) {
      // Before pickup: show restaurant location
      // After pickup: show customer location
      if (currentOrder?.status === 'out_for_delivery' && customerLocation) {
        return customerLocation;
      } else if (restaurantLocation) {
        return restaurantLocation;
      }
      return currentLocation;
    } else {
      // Customer view: show driver location when out for delivery
      return currentOrder?.status === 'out_for_delivery' && driverLocation ? driverLocation : customerLocation;
    }
  };

  const targetLocation = getTargetLocation();
  const vendorLocation =
    currentOrder?.vendorId?.vendorInfo?.latitude && currentOrder?.vendorId?.vendorInfo?.longitude
      ? {
          latitude: currentOrder.vendorId.vendorInfo.latitude,
          longitude: currentOrder.vendorId.vendorInfo.longitude,
        }
      : null;
  const effectiveRestaurantLocation = restaurantLocation || vendorLocation;
  // Always show map for delivery partner, show for customer when order is out for delivery
  const showMap = isDeliveryPartner 
    ? true
    : currentOrder?.status === 'out_for_delivery';
  
  const initialRegion = targetLocation || currentLocation || effectiveRestaurantLocation || {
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
        <Text style={styles.orderId}>
          Order #{currentOrder?._id ? currentOrder._id.slice(-6) : 'N/A'}
        </Text>
        <Text style={styles.orderDate}>
          {currentOrder?.createdAt ? new Date(currentOrder.createdAt).toLocaleString() : ''}
        </Text>
      </View>
        {socketConnected && (
          <View style={styles.connectionIndicator}>
            <View style={styles.connectionDot} />
            <Text style={styles.connectionText}>Live</Text>
          </View>
        )}
      </View>

      {showMap && (
        <View style={styles.mapContainer}>
          <MapView
            provider={PROVIDER_GOOGLE}
            ref={mapRef}
            style={styles.map}
            initialRegion={{
              ...initialRegion,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
            showsUserLocation={true}
            showsMyLocationButton={true}
            followsUserLocation={isDeliveryPartner && isTracking}
            onMapReady={() => {
              // Map is ready, prevent unnecessary re-renders
              console.log('✅ Map ready');
            }}
            // Prevent map from reloading on every update
            key={orderId}
          >
            {isDeliveryPartner ? (
              <>
                {/* Delivery partner's current location */}
                {currentLocation && (
                  <Marker
                    coordinate={{
                      latitude: currentLocation.latitude,
                      longitude: currentLocation.longitude,
                    }}
                    title="Your Location"
                    description="Driver"
                  >
                    <View style={styles.driverMarker}>
                      <Ionicons name="bicycle" size={30} color="#fff" />
                    </View>
                  </Marker>
                )}
                {/* Restaurant location (before pickup) */}
                {restaurantLocation && currentOrder.status !== 'out_for_delivery' && (
                  <Marker
                    coordinate={{
                      latitude: restaurantLocation.latitude,
                      longitude: restaurantLocation.longitude,
                    }}
                    title="Restaurant"
                    description="Pickup Location"
                    pinColor="#F97316"
                  >
                    <View style={styles.restaurantMarker}>
                      <Ionicons name="restaurant" size={24} color="#fff" />
                    </View>
                  </Marker>
                )}
                {/* Customer location (after pickup) */}
                {customerLocation && currentOrder.status === 'out_for_delivery' && (
                  <Marker
                    coordinate={{
                      latitude: customerLocation.latitude,
                      longitude: customerLocation.longitude,
                    }}
                    title="Delivery Address"
                    description="Customer Location"
                    pinColor="#007AFF"
                  >
                    <View style={styles.customerMarker}>
                      <Ionicons name="location" size={20} color="#fff" />
                    </View>
                  </Marker>
                )}
                {/* Route from driver to customer (only when tracking is active and order is out for delivery) */}
                {isTracking && currentLocation && customerLocation && currentOrder.status === 'out_for_delivery' && path.length > 2 && (
                  <Polyline
                    coordinates={path}
                    strokeColor="#14A800"
                    strokeWidth={4}
                  />
                )}
              </>
            ) : (
              <>
                {/* Customer view */}
                {currentOrder.status === 'out_for_delivery' && driverLocation && (
                  <Marker.Animated
                    coordinate={driverAnimatedRegion}
                    title="Driver"
                    description="Your order is on the way"
                  >
                    <View style={styles.driverMarker}>
                      <Ionicons name="bicycle" size={30} color="#fff" />
                    </View>
                  </Marker.Animated>
                )}
                {customerLocation && (
                  <Marker
                    coordinate={{
                      latitude: customerLocation.latitude,
                      longitude: customerLocation.longitude,
                    }}
                    title="Your Location"
                    pinColor="#007AFF"
                  >
                    <View style={styles.customerMarker}>
                      <Ionicons name="location" size={20} color="#fff" />
                    </View>
                  </Marker>
                )}
                {effectiveRestaurantLocation &&
                  currentOrder.status !== 'out_for_delivery' &&
                  currentOrder.status !== 'delivered' && (
                    <Marker
                      coordinate={effectiveRestaurantLocation}
                      title="Restaurant"
                      description="Pickup Location"
                    >
                      <View style={styles.restaurantMarker}>
                        <Ionicons name="storefront" size={22} color="#fff" />
                    </View>
                  </Marker>
                )}
                {/* Route from driver to customer (only when order is out for delivery) */}
                {path.length > 2 && currentOrder.status === 'out_for_delivery' && (
                  <Polyline
                    coordinates={path}
                    strokeColor="#14A800"
                    strokeWidth={5}
                  />
                )}
              </>
            )}
          </MapView>
          
          {/* Re-center Button - Only for customer view */}
          {!isDeliveryPartner && driverLocation && customerLocation && (
                    <TouchableOpacity
              style={styles.recenterButton}
              onPress={() => {
                if (mapRef.current && driverLocation && customerLocation) {
                  mapRef.current.fitToCoordinates(
                    [
                      { latitude: driverLocation.latitude, longitude: driverLocation.longitude },
                      { latitude: customerLocation.latitude, longitude: customerLocation.longitude },
                    ],
                    { edgePadding: { top: 100, right: 50, bottom: 200, left: 50 }, animated: true }
                  );
                }
              }}
                    >
              <Ionicons name="locate" size={18} color="#14A800" />
              <Text style={styles.recenterText}>Re-centre</Text>
                    </TouchableOpacity>
                  )}
            </View>
          )}

      {/* Bottom Panel (40% height) - Only for customer view when order is out for delivery */}
      {!isDeliveryPartner && currentOrder && currentOrder.status === 'out_for_delivery' && (
        <View style={styles.bottomPanel}>
          <ScrollView 
            style={styles.bottomPanelScroll} 
            contentContainerStyle={styles.bottomPanelContent}
            showsVerticalScrollIndicator={false}
          >
            <DeliveryStatusCard
              status={currentOrder.status}
              eta={eta || '12 min'}
              distance={distance || '2.6 km'}
              progress={calculateProgress()}
            />
            
            {assignedPartner ? (
              <DeliveryPartnerCard
                partner={assignedPartner}
                onCall={(err) => {
                  if (err) {
                    Alert.alert('Error', 'Unable to make phone call');
                  }
                }}
                onMessage={() => {
                  const partnerPhone = assignedPartner.phone || assignedPartner.deliveryInfo?.phone;
                  console.log('💬 Opening chat with delivery partner:', { 
                    partnerName: assignedPartner.name,
                    partnerPhone,
                    partnerImage: assignedPartner.profilePicture || assignedPartner.deliveryInfo?.profileImage
                  });
                  
                  navigation.navigate('Chat', {
                    orderId: currentOrder._id,
                    partnerName: assignedPartner.name,
                    partnerImage: assignedPartner.profilePicture || assignedPartner.deliveryInfo?.profileImage,
                    partnerId: assignedPartner._id || assignedPartner.id,
                    partnerPhone,
                  });
                }}
              />
            ) : (
              <View style={styles.partnerPlaceholder}>
                <Text style={styles.partnerPlaceholderText}>Delivery partner will be assigned soon</Text>
            </View>
          )}
            
            <DeliveryAddressCard
              address={currentOrder?.deliveryAddress || currentOrder?.deliveryLocation?.address}
              phone={currentOrder?.deliveryPhone}
            />
          </ScrollView>
        </View>
      )}

      {/* Order Details ScrollView - Only show when not in delivery tracking mode */}
      {(!showMap || isDeliveryPartner || currentOrder?.status !== 'out_for_delivery') && (
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order Status</Text>
        <View style={styles.timeline}>
          {statusSteps.map((step, index) => {
            const isCompleted = index <= currentStepIndex;
            const isCurrent = index === currentStepIndex;

            return (
              <View key={step.key} style={styles.timelineItem}>
                <View style={styles.timelineLine}>
                  <View
                    style={[
                      styles.timelineDot,
                      isCompleted && styles.timelineDotActive,
                    ]}
                  >
                    {isCompleted && (
                      <Ionicons name="checkmark" size={16} color="#fff" />
                    )}
                  </View>
                  {index < statusSteps.length - 1 && (
                    <View
                      style={[
                        styles.timelineConnector,
                        isCompleted && styles.timelineConnectorActive,
                      ]}
                    />
                  )}
                </View>
                <View style={styles.timelineContent}>
                  <Text
                    style={[
                      styles.timelineLabel,
                      isCurrent && styles.timelineLabelActive,
                    ]}
                  >
                    {step.label}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order Items</Text>
        {currentOrder?.items && Array.isArray(currentOrder.items) ? (
          currentOrder.items.map((item, index) => (
            <View key={item?._id || index} style={styles.orderItem}>
              <Text style={styles.itemName}>{item?.name || 'Unknown Item'}</Text>
              <Text style={styles.itemQuantity}>x{item?.quantity || 0}</Text>
              <Text style={styles.itemPrice}>
                ${((item?.price || 0) * (item?.quantity || 0)).toFixed(2)}
              </Text>
          </View>
          ))
        ) : (
          <Text style={styles.infoText}>No items found</Text>
        )}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalAmount}>
            ${currentOrder?.totalPrice ? currentOrder.totalPrice.toFixed(2) : '0.00'}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Delivery Information</Text>
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={20} color="#14A800" />
        <Text style={styles.infoText}>{currentOrder?.deliveryAddress || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={20} color="#14A800" />
        <Text style={styles.infoText}>{currentOrder?.deliveryPhone || 'N/A'}</Text>
          </View>
          {assignedPartner && (
            <View style={styles.infoRow}>
              <Ionicons name="person-circle-outline" size={20} color="#14A800" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Delivery Partner</Text>
                <Text style={styles.infoValue}>
                  {assignedPartner?.name || 'On the way'}
                  {assignedPartner?.phone ? ` • ${assignedPartner.phone}` : ''}
                </Text>
              </View>
            </View>
          )}
      </View>
    </ScrollView>
      )}

      {!isDeliveryPartner && (
        <CustomModal
          visible={ratingModalVisible}
          onClose={() => setRatingModalVisible(false)}
          title="Rate your order"
        >
          <View style={styles.ratingModalContent}>
            <Text style={styles.ratingModalLabel}>Food quality</Text>
            <RatingSelector value={foodRatingValue} onSelect={setFoodRatingValue} />

            <Text style={[styles.ratingModalLabel, { marginTop: 12 }]}>
              Delivery experience
            </Text>
            <RatingSelector value={deliveryRatingValue} onSelect={setDeliveryRatingValue} />

            <TextInput
              style={styles.ratingInput}
              placeholder="Share your feedback (optional)"
              placeholderTextColor="#94A3B8"
              value={ratingComment}
              onChangeText={setRatingComment}
              multiline
            />

            <View style={styles.modalActions}>
              <ActionButton
                label="Maybe later"
                variant="secondary"
                onPress={() => setRatingModalVisible(false)}
                style={styles.modalButton}
              />
              <ActionButton
                label="Submit"
                icon="star"
                onPress={handleSubmitRating}
                style={styles.modalButton}
                disabled={submittingRating}
              />
            </View>
          </View>
        </CustomModal>
      )}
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
  errorContainer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#92400E',
    fontWeight: '600',
    marginBottom: 5,
  },
  errorSubtext: {
    fontSize: 12,
    color: '#92400E',
    opacity: 0.8,
  },
  header: {
    backgroundColor: '#14A800',
    padding: 20,
    paddingTop: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  orderDate: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
  },
  connectionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
    marginRight: 5,
  },
  connectionText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  mapContainer: {
    height: '60%', // 60% screen height as per requirements
    width: '100%',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  recenterButton: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    gap: 6,
  },
  recenterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#14A800',
  },
  bottomPanel: {
    height: '40%', // 40% screen height for bottom panel
    width: '100%',
    backgroundColor: '#f5f5f5',
  },
  bottomPanelScroll: {
    flex: 1,
  },
  bottomPanelContent: {
    padding: 16,
    paddingBottom: 32,
  },
  partnerPlaceholder: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  partnerPlaceholderText: {
    fontSize: 14,
    color: '#64748B',
    fontStyle: 'italic',
  },
  mapOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
  },
  customerTrackingCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
  },
  customerTrackingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerTrackingLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  customerTrackingSubLabel: {
    fontSize: 13,
    color: '#475569',
    marginTop: 2,
  },
  customerStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  customerStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#15803D',
  },
  customerRouteRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  customerRouteStat: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 6,
  },
  customerRouteValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 6,
  },
  customerRouteLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  customerRouteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  customerRouteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  customerRouteButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  driverInfoCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  driverInfoText: {
    marginLeft: 10,
    flex: 1,
  },
  driverInfoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  driverInfoSubtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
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
  restaurantMarker: {
    backgroundColor: '#F97316',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  panel: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#f5f5f5',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  timeline: {
    marginLeft: 10,
  },
  timelineItem: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  timelineLine: {
    alignItems: 'center',
    marginRight: 15,
  },
  timelineDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineDotActive: {
    backgroundColor: '#14A800',
  },
  timelineConnector: {
    width: 2,
    height: 40,
    backgroundColor: '#e0e0e0',
    marginTop: 5,
  },
  timelineConnectorActive: {
    backgroundColor: '#14A800',
  },
  timelineContent: {
    flex: 1,
    justifyContent: 'center',
  },
  timelineLabel: {
    fontSize: 16,
    color: '#666',
  },
  timelineLabelActive: {
    color: '#14A800',
    fontWeight: 'bold',
  },
  orderItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  itemName: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  itemQuantity: {
    fontSize: 16,
    color: '#666',
    marginRight: 10,
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 2,
    borderTopColor: '#f0f0f0',
  },
  totalLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  totalAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#14A800',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  infoText: {
    fontSize: 16,
    color: '#666',
    marginLeft: 10,
    flex: 1,
  },
  infoContent: {
    marginLeft: 10,
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '600',
  },
  startTrackingButton: {
    backgroundColor: '#14A800',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    alignItems: 'center',
  },
  startTrackingButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  ratingModalContent: {
    paddingBottom: 10,
  },
  ratingModalLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 6,
  },
  ratingSelectorRow: {
    flexDirection: 'row',
    gap: 6,
  },
  ratingInput: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    color: '#0F172A',
  },
});

export default OrderTrackingScreen;
