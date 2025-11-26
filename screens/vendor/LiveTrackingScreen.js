import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrder } from '../../redux/slices/orderSlice';
import { initializeSocket, getSocket } from '../../config/socket';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';

const VendorLiveTrackingScreen = ({ route, navigation }) => {

  const orderId = route?.params?.orderId ?? null;

  const dispatch = useDispatch();
  const { currentOrder, loading } = useSelector((state) => state.orders);
  const { user } = useSelector((state) => state.auth);

  const mapRef = useRef(null);
  const vendorWatcher = useRef(null);

  const [driverLocation, setDriverLocation] = useState(null);
  const [customerLocation, setCustomerLocation] = useState(null);
  const [vendorLocation, setVendorLocation] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [sharingLocation, setSharingLocation] = useState(false);

  // ✅ Handle invalid orderId
  if (!orderId) {
    return (
      <View style={styles.centered}>
        <Text>Invalid order ID</Text>
      </View>
    );
  }

  // ✅ Load order + connect socket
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
        socket.off('connect');
        socket.off('disconnect');
      }

      if (vendorWatcher.current) {
        vendorWatcher.current.remove();
        vendorWatcher.current = null;
      }
    };
  }, [orderId]);

  // ✅ API Safe Socket Connection
  const initializeSocketConnection = () => {
    const socket = initializeSocket();

    if (!socket) {
      console.warn('⚠️ Vendor socket init failed');
      return;
    }

    socket.on('connect', () => {
      console.log('✅ Vendor socket connected');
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
      console.log('🔌 Vendor socket disconnected');
      setSocketConnected(false);
    });

    socket.on('updateDriverLocation', (data) => {
      if (!data || !data.location || data.orderId !== orderId) return;

      const { latitude, longitude } = data.location;
      if (!latitude || !longitude) return;

      setDriverLocation({ latitude, longitude });
    });

    socket.on('updateCustomerLocation', (data) => {
      if (!data || !data.location || data.orderId !== orderId) return;

      const { latitude, longitude } = data.location;
      if (!latitude || !longitude) return;

      setCustomerLocation({ latitude, longitude });
    });

    socket.on('updateVendorLocation', (data) => {
      if (!data || !data.location || data.orderId !== orderId) return;

      const { latitude, longitude } = data.location;
      if (!latitude || !longitude) return;

      setVendorLocation({ latitude, longitude });
    });
  };

  // ✅ Safe location permissions
  const requestLocationPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Enable location to share cafe location.');
    }
  };

  // ✅ Start vendor location share
  const startSharingLocation = async () => {

    if (!user?._id) {
      Alert.alert("Error", "User not loaded yet.");
      return;
    }

    const socket = getSocket();
    if (!socket || !socket.connected) {
      Alert.alert("Error", "Socket not connected");
      return;
    }

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please allow location access.');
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

        if (!coords?.latitude || !coords?.longitude) return;

        const update = {
          vendorId: user._id,
          orderId,
          latitude: coords.latitude,
          longitude: coords.longitude,
        };

        setVendorLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
        });

        socket.emit('vendorLocation', update);
      }
    );

    setSharingLocation(true);
  };

  // ✅ Stop sharing
  const stopSharingLocation = () => {
    if (vendorWatcher.current) {
      vendorWatcher.current.remove();
      vendorWatcher.current = null;
    }
    setSharingLocation(false);
  };

  // ✅ Loading Safe UI
  if (loading || !currentOrder?._id) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#14A800" />
        <Text>Loading tracking...</Text>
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

  const orderShortId = currentOrder?._id
    ? currentOrder._id.slice(-6)
    : "------";

  const orderStatus = currentOrder?.status
    ? currentOrder.status.replace('_', ' ').toUpperCase()
    : "PROCESSING";

  return (
    <View style={styles.container}>
      
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <Text style={styles.orderTitle}>Order #{orderShortId}</Text>
          <Text style={styles.orderSubtitle}>{orderStatus}</Text>
        </View>

        {socketConnected && (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Live</Text>
          </View>
        )}
      </View>

      {/* MAP */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
      >

        {/* Driver Marker */}
        {driverLocation && (
          <Marker coordinate={driverLocation} title="Driver">
            <View style={[styles.marker, styles.driverMarker]}>
              <Ionicons name="bicycle" size={26} color="#fff" />
            </View>
          </Marker>
        )}

        {/* Customer Marker */}
        {customerLocation && (
          <Marker coordinate={customerLocation} title="Customer">
            <View style={[styles.marker, styles.customerMarker]}>
              <Ionicons name="pin" size={20} color="#fff" />
            </View>
          </Marker>
        )}

        {/* Vendor Marker */}
        {vendorLocation && (
          <Marker coordinate={vendorLocation} title="Cafe">
            <View style={[styles.marker, styles.vendorMarker]}>
              <Ionicons name="cafe" size={22} color="#fff" />
            </View>
          </Marker>
        )}

        {/* Route Line */}
        {driverLocation && customerLocation && (
          <Polyline
            coordinates={[driverLocation, customerLocation]}
            strokeColor="#14A800"
            strokeWidth={3}
            lineDashPattern={[5, 5]}
          />
        )}
      </MapView>

      {/* INFO PANEL */}
      <View style={styles.infoPanel}>
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={20} color="#14A800" />
          <Text style={styles.infoValue}>
            {currentOrder?.deliveryAddress || "N/A"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="call-outline" size={20} color="#14A800" />
          <Text style={styles.infoValue}>
            {currentOrder?.deliveryPhone || "N/A"}
          </Text>
        </View>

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
  );
};

export default VendorLiveTrackingScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    backgroundColor: '#14A800',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center'
  },

  headerContent: {
    marginLeft: 12,
    flex: 1
  },

  orderTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },

  orderSubtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    marginTop: 4
  },

  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    padding: 6,
    borderRadius: 16,
  },

  liveDot: {
    width: 8,
    height: 8,
    backgroundColor: '#fff',
    borderRadius: 4,
    marginRight: 6
  },

  liveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600'
  },

  map: { flex: 1 },

  infoPanel: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 16,
  },

  infoRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center'
  },

  infoValue: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A'
  },

  shareButton: {
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#14A800',
    alignItems: 'center'
  },

  stopButton: {
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#EF4444',
    alignItems: 'center'
  },

  shareButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700'
  },

  marker: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff'
  },

  driverMarker: { backgroundColor: '#14A800' },
  customerMarker: { backgroundColor: '#6366F1' },
  vendorMarker: { backgroundColor: '#F97316' }
});
