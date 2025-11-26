import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';

const NearbyDeliveryPartnersScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { orderId } = route.params || {};
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [vendorLocation, setVendorLocation] = useState(null);
  const [locationWarning, setLocationWarning] = useState(null);
  const [radiusKm] = useState(8);

  useEffect(() => {
    loadNearbyPartners();
  }, []);

  const fetchVendorLocation = async () => {
    try {
      const response = await api.get('/vendor/profile');
      const vendor = response.data.data;
      const lat = vendor?.vendorInfo?.latitude;
      const lng = vendor?.vendorInfo?.longitude;
      if (typeof lat === 'number' && typeof lng === 'number') {
        const coords = { latitude: lat, longitude: lng };
        setVendorLocation(coords);
        setLocationWarning(null);
        return coords;
      }
      setLocationWarning(
        'Set your restaurant location in Profile so we can search nearby drivers.'
      );
      return null;
    } catch (error) {
      console.error('Error fetching vendor profile:', error);
      setLocationWarning('Unable to load your location. Please retry.');
      return null;
    }
  };

  const loadNearbyPartners = async () => {
    setLoading(true);
    try {
      const coords = vendorLocation || (await fetchVendorLocation());
      if (!coords) {
        setPartners([]);
        return;
      }
      const response = await api.get('/vendor/nearby-delivery-partners', {
        params: {
          latitude: coords.latitude,
          longitude: coords.longitude,
          radius: radiusKm,
        },
      });
      setPartners(response.data.data || []);
    } catch (error) {
      console.error('Error loading partners:', error);
      Alert.alert('Error', 'Failed to load nearby delivery partners');
    } finally {
      setLoading(false);
    }
  };

  const handleSendRequest = async (partnerId) => {
    if (!orderId) {
      Alert.alert('Error', 'Order ID is required');
      return;
    }

    Alert.alert(
      'Send Pickup Request',
      'Send a pickup request to this delivery partner?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            try {
              await api.post('/vendor/pickup-requests', {
                orderId,
                deliveryPartnerId: partnerId,
              });
              Alert.alert('Success', 'Pickup request sent to delivery partner');
              navigation.goBack();
            } catch (error) {
              Alert.alert('Error', error.response?.data?.message || 'Failed to send request');
            }
          },
        },
      ]
    );
  };

  const renderPartner = ({ item }) => (
    <View style={styles.partnerCard}>
      <View style={styles.partnerInfo}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.name?.charAt(0)?.toUpperCase() || 'D'}</Text>
        </View>
        <View style={styles.partnerDetails}>
          <Text style={styles.partnerName}>{item.name}</Text>
          <View style={styles.distanceRow}>
            <Ionicons name="location" size={16} color="#14A800" />
            <Text style={styles.distance}>{item.distance} km away</Text>
          </View>
          {item.vehicleType && (
            <Text style={styles.vehicleType}>{item.vehicleType}</Text>
          )}
        </View>
      </View>
      {orderId && (
        <TouchableOpacity
          style={styles.requestButton}
          onPress={() => handleSendRequest(item._id)}
        >
          <Ionicons name="send-outline" size={20} color="#fff" />
          <Text style={styles.requestButtonText}>Send Request</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nearby Delivery Partners</Text>
        <View style={styles.placeholder} />
      </View>

      <FlatList
        data={partners}
        renderItem={renderPartner}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadNearbyPartners} />}
        ListEmptyComponent={
          !loading && (
            <View style={styles.emptyState}>
              <Ionicons name="bicycle-outline" size={56} color="#cbd5f5" />
              <Text style={styles.emptyTitle}>
                {locationWarning ? 'Location needed' : 'No delivery partners nearby'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {locationWarning ||
                  'Try refreshing in a moment or adjust your radius from the profile screen.'}
              </Text>
              {locationWarning && (
                <TouchableOpacity
                  style={styles.updateLocationButton}
                  onPress={() => navigation.navigate('Profile')}
                >
                  <Ionicons name='navigate' size={18} color='#fff' />
                  <Text style={styles.updateLocationText}>Update Cafe Location</Text>
                </TouchableOpacity>
              )}
            </View>
          )
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#14A800',
    paddingTop: 52,
    paddingBottom: 24,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  placeholder: {
    width: 40,
  },
  listContent: {
    padding: 20,
  },
  partnerCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  partnerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarText: {
    color: '#15803D',
    fontSize: 20,
    fontWeight: '800',
  },
  partnerDetails: {
    flex: 1,
  },
  partnerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  distance: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  vehicleType: {
    fontSize: 12,
    color: '#94A3B8',
  },
  requestButton: {
    backgroundColor: '#14A800',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  requestButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  updateLocationButton: {
    marginTop: 16,
    backgroundColor: '#14A800',
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  updateLocationText: {
    color: '#fff',
    fontWeight: '700',
  },
});

export default NearbyDeliveryPartnersScreen;

