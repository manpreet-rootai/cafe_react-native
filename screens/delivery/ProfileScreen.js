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
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../../redux/slices/authSlice';
import {
  fetchDeliveryProfile,
  updateDeliveryProfile,
  updateDeliveryLocation,
} from '../../redux/slices/deliverySlice';
import SafeImage from '../../components/SafeImage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

const DeliveryProfileScreen = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    profile,
    loadingProfile,
    updatingProfile,
  } = useSelector((state) => state.delivery);

  const [form, setForm] = useState({
    phone: '',
    vehicleType: '',
    vehicleNumber: '',
    licenseNumber: '',
    serviceRadius: '5',
    bio: '',
    isAvailable: true,
  });
  const [profileImage, setProfileImage] = useState(null);

  useEffect(() => {
    dispatch(fetchDeliveryProfile());
  }, []);

  useEffect(() => {
    if (profile) {
      setForm({
        phone: profile.phone || '',
        vehicleType: profile.deliveryInfo?.vehicleType || '',
        vehicleNumber: profile.deliveryInfo?.vehicleNumber || '',
        licenseNumber: profile.deliveryInfo?.licenseNumber || '',
        serviceRadius: profile.deliveryInfo?.serviceRadius?.toString() || '5',
        bio: profile.deliveryInfo?.bio || '',
        isAvailable:
          profile.deliveryInfo?.isAvailable !== undefined
            ? profile.deliveryInfo.isAvailable
            : true,
      });
      setProfileImage(
        profile.deliveryInfo?.profileImage ||
          profile.profilePicture ||
          null
      );
    }
  }, [profile]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setProfileImage(result.assets[0]);
    }
  };

  const handleSave = async () => {
    try {
      const data = new FormData();
      data.append('phone', form.phone);
      data.append('vehicleType', form.vehicleType);
      data.append('vehicleNumber', form.vehicleNumber);
      data.append('licenseNumber', form.licenseNumber);
      data.append('serviceRadius', form.serviceRadius || '5');
      data.append('bio', form.bio);
      data.append('isAvailable', form.isAvailable ? 'true' : 'false');

      if (profileImage && profileImage.uri) {
        data.append('profileImage', {
          uri: profileImage.uri,
          type: profileImage.type || 'image/jpeg',
          name: profileImage.uri.split('/').pop() || 'driver.jpg',
        });
      }

      await dispatch(updateDeliveryProfile(data)).unwrap();
      Alert.alert('Success', 'Profile updated successfully');
      dispatch(fetchDeliveryProfile());
    } catch (error) {
      Alert.alert('Error', error || 'Failed to update profile');
    }
  };

  const handleShareLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Please enable location access.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      await dispatch(
        updateDeliveryLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
        })
      ).unwrap();
      Alert.alert('Success', 'Location updated for vendors');
    } catch (error) {
      Alert.alert('Error', error || 'Unable to update location');
    }
  };

  const handleToggleAvailability = async (value) => {
    setForm((prev) => ({ ...prev, isAvailable: value }));
    try {
      const data = new FormData();
      data.append('isAvailable', value ? 'true' : 'false');
      await dispatch(updateDeliveryProfile(data)).unwrap();
    } catch (error) {
      Alert.alert('Error', error || 'Unable to update availability');
    }
  };

  const handleLogout = () => {
    dispatch(logout());
  };

  if (loadingProfile && !profile) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.avatar} onPress={pickImage}>
          {profileImage ? (
            <SafeImage
              source={typeof profileImage === 'string' ? profileImage : profileImage.uri}
              style={styles.avatarImage}
              placeholder={
                <Text style={styles.avatarInitial}>
                  {user?.name?.charAt(0)?.toUpperCase() || 'D'}
                </Text>
              }
            />
          ) : (
            <Text style={styles.avatarInitial}>
              {user?.name?.charAt(0)?.toUpperCase() || 'D'}
            </Text>
          )}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={16} color="#fff" />
          </View>
        </TouchableOpacity>
        <Text style={styles.name}>{user?.name}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity style={styles.locationChip} onPress={handleShareLocation}>
            <Ionicons name="navigate" size={16} color="#14A800" />
            <Text style={styles.locationChipText}>Update live location</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutChip} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={16} color="#fff" />
            <Text style={styles.logoutChipText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionRow}>
          <View>
            <Text style={styles.sectionLabel}>Availability</Text>
            <Text style={styles.sectionValue}>
              {form.isAvailable ? 'Online to accept orders' : 'Offline'}
            </Text>
          </View>
          <Switch
            value={form.isAvailable}
            onValueChange={handleToggleAvailability}
            trackColor={{ false: '#CBD5F5', true: '#22C55E' }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="speedometer-outline" size={18} color="#475569" />
          <Text style={styles.metaText}>
            Service radius: {form.serviceRadius || '5'} km
          </Text>
        </View>
        {profile?.deliveryInfo?.lastOnline && (
          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={18} color="#475569" />
            <Text style={styles.metaText}>
              Last online:{' '}
              {new Date(profile.deliveryInfo.lastOnline).toLocaleString()}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Details</Text>
        <TextInput
          style={styles.input}
          placeholder="Phone number"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(text) => setForm((prev) => ({ ...prev, phone: text }))}
        />
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Short bio / experience"
          multiline
          numberOfLines={3}
          value={form.bio}
          onChangeText={(text) => setForm((prev) => ({ ...prev, bio: text }))}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Vehicle Information</Text>
        <TextInput
          style={styles.input}
          placeholder="Vehicle type (Bike / Scooter / Cycle)"
          value={form.vehicleType}
          onChangeText={(text) => setForm((prev) => ({ ...prev, vehicleType: text }))}
        />
        <TextInput
          style={styles.input}
          placeholder="Vehicle number"
          autoCapitalize="characters"
          value={form.vehicleNumber}
          onChangeText={(text) => setForm((prev) => ({ ...prev, vehicleNumber: text }))}
        />
        <TextInput
          style={styles.input}
          placeholder="License / ID number"
          value={form.licenseNumber}
          onChangeText={(text) => setForm((prev) => ({ ...prev, licenseNumber: text }))}
        />
        <TextInput
          style={styles.input}
          placeholder="Service radius (km)"
          keyboardType="numeric"
          value={form.serviceRadius}
          onChangeText={(text) => setForm((prev) => ({ ...prev, serviceRadius: text }))}
        />
      </View>

      <TouchableOpacity
        style={[styles.saveButton, updatingProfile && styles.disabledButton]}
        onPress={handleSave}
        disabled={updatingProfile}
      >
        {updatingProfile ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.saveButtonText}>Save Profile</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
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
    paddingTop: 60,
    paddingBottom: 30,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  avatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 3,
    borderColor: '#fff',
    position: 'relative',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: 36,
    fontWeight: '700',
    color: '#fff',
  },
  cameraBadge: {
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
  name: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  email: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 4,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
  },
  locationChipText: {
    color: '#0F172A',
    fontWeight: '600',
  },
  logoutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F97316',
  },
  logoutChipText: {
    color: '#fff',
    fontWeight: '600',
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 18,
    borderRadius: 18,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  sectionValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    fontSize: 16,
    color: '#0F172A',
    marginBottom: 12,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  saveButton: {
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#14A800',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  metaText: {
    color: '#475569',
    fontWeight: '600',
  },
});

export default DeliveryProfileScreen;

