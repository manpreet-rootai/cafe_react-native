import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import SafeImage from '../../components/SafeImage';

const VendorProfileScreen = () => {
  const imageMediaType = ImagePicker.MediaType ? ImagePicker.MediaType.Images : ImagePicker.MediaTypeOptions.Images;
  const navigation = useNavigation();
  const { user } = useSelector((state) => state.auth);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({
    cafeName: '',
    location: '',
    isOpen: false,
    cuisines: '',
    priceForOne: '',
    averageDeliveryTime: '30-35 mins',
  });
  const [restaurantImage, setRestaurantImage] = useState(null);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const response = await api.get('/vendor/profile');
      const vendor = response.data.data;
      setProfile(vendor);
      setFormData({
        cafeName: vendor.vendorInfo?.cafeName || '',
        location: vendor.vendorInfo?.location || '',
        isOpen: vendor.vendorInfo?.isOpen || false,
        cuisines: vendor.vendorInfo?.cuisines?.join(', ') || '',
        priceForOne: vendor.vendorInfo?.priceForOne?.toString() || '',
        averageDeliveryTime: vendor.vendorInfo?.averageDeliveryTime || '30-35 mins',
      });
      if (vendor.vendorInfo?.restaurantImage) {
        setRestaurantImage(vendor.vendorInfo.restaurantImage);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      Alert.alert('Error', 'Failed to load profile');
    }
  };

  const handleGetCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required');
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude } = location.coords;

      // Reverse geocode to get address
      const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
      const address = geocode[0]?.formattedAddress || `${latitude}, ${longitude}`;

      setFormData({
        ...formData,
        location: address,
      });

      // Update backend with coordinates
      await api.patch('/vendor/profile', { latitude, longitude, location: address });
      Alert.alert('Success', 'Location updated');
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Error', 'Failed to get location');
    }
  };


  const pickRestaurantImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: imageMediaType,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled) {
      setRestaurantImage(result.assets[0]);
    }
  };

  const handleUpdateProfile = async () => {
    setLoading(true);
    try {
      const submitData = new FormData();
      submitData.append('cafeName', formData.cafeName);
      submitData.append('location', formData.location);
      submitData.append('averageDeliveryTime', formData.averageDeliveryTime);
      submitData.append('cuisines', formData.cuisines || '');
      if (formData.priceForOne) {
        submitData.append('priceForOne', formData.priceForOne);
      }
      if (profile?.vendorInfo?.latitude) submitData.append('latitude', profile.vendorInfo.latitude.toString());
      if (profile?.vendorInfo?.longitude) submitData.append('longitude', profile.vendorInfo.longitude.toString());

      if (restaurantImage && restaurantImage.uri) {
        submitData.append('restaurantImage', {
          uri: restaurantImage.uri,
          type: restaurantImage.type || 'image/jpeg',
          name: restaurantImage.uri.split('/').pop() || 'restaurant.jpg',
        });
      }

      // Don't set Content-Type header - let React Native set it automatically for FormData
      await api.patch('/vendor/profile', submitData);
      Alert.alert('Success', 'Profile updated successfully');
      loadProfile();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleOpen = async (value) => {
    setLoading(true);
    try {
      await api.patch('/vendor/profile', { isOpen: value });
      setFormData({ ...formData, isOpen: value });
      Alert.alert('Success', value ? 'Restaurant is now open' : 'Restaurant is now closed');
      loadProfile();
    } catch (error) {
      Alert.alert('Error', 'Failed to update status');
    } finally {
      setLoading(false);
    }
  };

  if (!profile) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Restaurant Profile</Text>
        <View style={styles.placeholder} />
      </View>


      <View style={styles.statusCard}>
        <View style={styles.statusRow}>
          <View>
            <Text style={styles.statusLabel}>Restaurant Status</Text>
            <Text style={styles.statusText}>{formData.isOpen ? 'Open' : 'Closed'}</Text>
          </View>
          <Switch
            value={formData.isOpen}
            onValueChange={handleToggleOpen}
            trackColor={{ false: '#ccc', true: '#14A800' }}
            thumbColor="#fff"
            disabled={loading}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Restaurant Information</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}></Text>
          <TouchableOpacity style={styles.imageContainer} onPress={pickRestaurantImage}>
            {restaurantImage ? (
              <SafeImage
                source={typeof restaurantImage === 'string' ? restaurantImage : restaurantImage.uri}
                style={styles.restaurantImage}
                placeholder={
                  <View style={styles.imagePlaceholder}>
                    <Ionicons name="image-outline" size={40} color="#14A800" />
                    <Text style={styles.imagePlaceholderText}>Tap to add restaurant image</Text>
                  </View>
                }
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons name="image-outline" size={40} color="#14A800" />
                <Text style={styles.imagePlaceholderText}>Tap to add restaurant image</Text>
              </View>
            )}
            <View style={styles.imageOverlay}>
              <Ionicons name="camera" size={20} color="#fff" />
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Restaurant Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter restaurant name"
            value={formData.cafeName}
            onChangeText={(text) => setFormData({ ...formData, cafeName: text })}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Location</Text>
          <View style={styles.locationRow}>
            <TextInput
              style={[styles.input, styles.locationInput]}
              placeholder="Enter location or use current location"
              value={formData.location}
              onChangeText={(text) => setFormData({ ...formData, location: text })}
            />
            <TouchableOpacity style={styles.locationButton} onPress={handleGetCurrentLocation}>
              <Ionicons name="location" size={20} color="#14A800" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Cuisines (comma separated)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., North Indian, Chinese, Beverages"
            value={formData.cuisines}
            onChangeText={(text) => setFormData({ ...formData, cuisines: text })}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Price for One (₹)</Text>
          <TextInput
            style={styles.input}
            placeholder="Average price per person"
            value={formData.priceForOne}
            onChangeText={(text) => setFormData({ ...formData, priceForOne: text })}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Average Delivery Time</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., 30-35 mins"
            value={formData.averageDeliveryTime}
            onChangeText={(text) => setFormData({ ...formData, averageDeliveryTime: text })}
          />
        </View>

        <TouchableOpacity
          style={[styles.saveButton, loading && styles.saveButtonDisabled]}
          onPress={handleUpdateProfile}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>Save Changes</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Offers</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('OffersManagement')}
          >
            <Ionicons name="add-circle" size={24} color="#14A800" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.manageButton}
          onPress={() => navigation.navigate('OffersManagement')}
        >
          <Ionicons name="pricetag-outline" size={24} color="#14A800" />
          <Text style={styles.manageButtonText}>Manage Offers</Text>
          <Ionicons name="chevron-forward" size={20} color="#666" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  profileImageSection: {
    alignItems: 'center',
    marginTop: -30,
    marginBottom: 10,
  },
  profileAvatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#fff',
  },
  profileAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 55,
  },
  profileAvatarInitial: {
    fontSize: 34,
    fontWeight: '700',
    color: '#14A800',
  },
  avatarCamera: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  profileImageLabel: {
    marginTop: 8,
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  statusCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: -20,
    borderRadius: 18,
    padding: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  statusText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 4,
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 18,
    padding: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationInput: {
    flex: 1,
  },
  locationButton: {
    padding: 14,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
  },
  saveButton: {
    backgroundColor: '#14A800',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  addButton: {
    padding: 4,
  },
  manageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    gap: 12,
  },
  manageButtonText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  imageContainer: {
    marginBottom: 20,
    alignItems: 'center',
    position: 'relative',
  },
  restaurantImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
  },
  imagePlaceholder: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#14A800',
    borderStyle: 'dashed',
  },
  imagePlaceholderText: {
    marginTop: 8,
    fontSize: 14,
    color: '#14A800',
    fontWeight: '600',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
});

export default VendorProfileScreen;
