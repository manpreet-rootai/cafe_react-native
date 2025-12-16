import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { decodePolyline } from '../../services/directions';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrder } from '../../redux/slices/orderSlice';
import { initializeSocket, getSocket } from '../../config/socket';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';

const VendorLiveTrackingScreen = ({ route, navigation }) => {
  const { orderId } = route.params;
  const dispatch = useDispatch();
  const { currentOrder, loading } = useSelector((state) => state.orders);
  const { user } = useSelector((state) => state.auth);

  const mapRef = useRef(null);
  const vendorWatcher = useRef(null);

  const [driverLocation, setDriverLocation] = useState(null);
  const [customerLocation, setCustomerLocation] = useState(null);
  const [vendorLocation, setVendorLocation] = useState(null);
  const [path, setPath] = useState([]);
  const [routeWarning, setRouteWarning] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [sharingLocation, setSharingLocation] = useState(false);

  useEffect(() => {
    dispatch(fetchOrder(orderId));
    initializeSocketConnection();
    requestLocationPermission();

    return () => {
      const socket = getSocket();
      if (socket) {
        socket.off('updateDriverLocation');
        socket.off('updateCustomerLocation');
        socket.off('updateVendorLocation');
        socket.off('orderRouteUpdated');
        socket.off('connect');
        socket.off('disconnect');
      }
      if (vendorWatcher.current) {
        vendorWatcher.current.remove();
        vendorWatcher.current = null;
      }
    };
  }, [orderId]);

  const initializeSocketConnection = () => {
    const socket = initializeSocket();

    if (!socket) {
      console.error('Vendor live tracking socket init failed');
      return;
    }

    socket.on('connect', () => {
      setSocketConnected(true);
      if (user?._id && orderId) {
        socket.emit('joinOrderRoom', {
          role: 'vendor',
          userId: user._id,
          orderId,
        });
      }
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('updateDriverLocation', (data) => {
      if (data.orderId === orderId) {
        setDriverLocation({
          latitude: data.location.latitude,
          longitude: data.location.longitude,
          heading: data.location.heading,
          speed: data.location.speed,
        });
      }
    });

    // Listen for route updates from server (road-following polyline)
    socket.on('orderRouteUpdated', (data) => {
      console.debug && console.debug('socket: orderRouteUpdated (vendor)', { orderId, hasPolyline: !!data?.polyline, coordsCount: data?.coordinates?.length || 0 });
      if (!data) return;
      try {
        let coords = [];
        if (Array.isArray(data.coordinates) && data.coordinates.length) {
          coords = data.coordinates.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
        } else if (data.polyline) {
          coords = decodePolyline(data.polyline);
        }

        if (coords && coords.length > 2) setPath(coords);
        // Save any warning from the server (REQUEST_DENIED, etc.) so it can be shown in UI
        setRouteWarning(data.warning || null);
      } catch (err) {
        // ignore
      }
    });

    socket.on('updateCustomerLocation', (data) => {
      if (data.orderId === orderId) {
        setCustomerLocation({
          latitude: data.location.latitude,
          longitude: data.location.longitude,
        });
      }
    });

    socket.on('updateVendorLocation', (data) => {
      if (data.orderId === orderId) {
        setVendorLocation({
          latitude: data.location.latitude,
          longitude: data.location.longitude,
        });
      }
    });
  };

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Enable location to share live cafe position.');
      }
    } catch (err) {
      console.warn('Vendor location permission error:', err);
    }
  };

  const startSharingLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Enable location to share live cafe position.');
      return;
    }

    const socket = getSocket();
    if (!socket || !socket.connected || !user?._id) {
      Alert.alert('Error', 'Unable to share location. Try again.');
      return;
    }

    if (vendorWatcher.current) {
      await vendorWatcher.current.remove();
      vendorWatcher.current = null;
    }

    vendorWatcher.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 20,
        timeInterval: 5000,
      },
      ({ coords }) => {
        const update = {
          vendorId: user._id,
          orderId,
          latitude: coords.latitude,
          longitude: coords.longitude,
        };

        setVendorLocation({ latitude: coords.latitude, longitude: coords.longitude });
        socket.emit('vendorLocation', update);
      }
    );

    setSharingLocation(true);
  };

  const stopSharingLocation = () => {
    if (vendorWatcher.current) {
      vendorWatcher.current.remove();
      vendorWatcher.current = null;
    }
    setSharingLocation(false);
  };

  if (loading || !currentOrder) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  const initialRegion =
    driverLocation ||
    customerLocation ||
    vendorLocation || {
      latitude: 28.6139,
      longitude: 77.209,
      latitudeDelta: 0.03,
      longitudeDelta: 0.03,
    };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.orderTitle}>Order #{currentOrder._id.slice(-6)}</Text>
          <Text style={styles.orderSubtitle}>
            {currentOrder.status.replace('_', ' ').toUpperCase()}
          </Text>
        </View>
        {socketConnected && (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Live</Text>
          </View>
        )}
      </View>

      {routeWarning && (
        <View style={styles.routeWarningBar}>
          <Text style={styles.routeWarningText}>{routeWarning}</Text>
        </View>
      )}

      <MapView
        provider={PROVIDER_GOOGLE}
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        showsUserLocation={false}
      >
        {driverLocation && (
          <Marker
            coordinate={{
              latitude: driverLocation.latitude,
              longitude: driverLocation.longitude,
            }}
            title="Driver"
            description="Delivery partner"
          >
            <View style={[styles.marker, styles.driverMarker]}>
              <Ionicons name="bicycle" size={26} color="#fff" />
            </View>
          </Marker>
        )}

        {customerLocation && (
          <Marker
            coordinate={{
              latitude: customerLocation.latitude,
              longitude: customerLocation.longitude,
            }}
            title="Customer"
            description="Delivery address"
          >
            <View style={[styles.marker, styles.customerMarker]}>
              <Ionicons name="pin" size={20} color="#fff" />
            </View>
          </Marker>
        )}

        {vendorLocation && (
          <Marker
            coordinate={{
              latitude: vendorLocation.latitude,
              longitude: vendorLocation.longitude,
            }}
            title="Cafe"
            description="Your current position"
          >
            <View style={[styles.marker, styles.vendorMarker]}>
              <Ionicons name="cafe" size={22} color="#fff" />
            </View>
          </Marker>
        )}

        {path.length > 2 && (
          <Polyline
            coordinates={path}
            strokeColor="#14A800"
            strokeWidth={3}
          />
        )}
      </MapView>

      <View style={styles.infoPanel}>
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={20} color="#14A800" />
          <Text style={styles.infoValue}>{currentOrder.deliveryAddress}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="call-outline" size={20} color="#14A800" />
          <Text style={styles.infoValue}>{currentOrder.deliveryPhone}</Text>
        </View>

        <View style={styles.buttonRow}>
          {!sharingLocation ? (
            <TouchableOpacity style={styles.shareButton} onPress={startSharingLocation}>
              <Ionicons name="share-social" size={18} color="#fff" />
              <Text style={styles.shareButtonText}>Share cafe location</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.stopButton} onPress={stopSharingLocation}>
              <Ionicons name="pause-circle" size={18} color="#fff" />
              <Text style={styles.shareButtonText}>Stop sharing</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#14A800',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 6,
  },
  headerContent: {
    flex: 1,
    marginLeft: 10,
  },
  orderTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },
  orderSubtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
    marginRight: 6,
  },
  liveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  map: {
    flex: 1,
  },
  marker: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  driverMarker: {
    backgroundColor: '#14A800',
  },
  customerMarker: {
    backgroundColor: '#6366F1',
  },
  vendorMarker: {
    backgroundColor: '#F97316',
  },
  infoPanel: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 16,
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
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoValue: {
    flex: 1,
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '600',
  },
  buttonRow: {
    marginTop: 6,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#14A800',
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#EF4444',
  },
  shareButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});

export default VendorLiveTrackingScreen;


