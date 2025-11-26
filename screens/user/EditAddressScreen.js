import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import api from '../../config/api';

const EditAddressScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { addressId, addressData: initialData } = route.params || {};

  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    label: 'Home',
    fullAddress: '',
    area: '',
    apartmentName: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
  });

  useEffect(() => {
    if (addressId) {
      fetchAddress();
    } else if (initialData) {
      setFormData({
        label: 'Home',
        fullAddress: initialData.fullAddress || '',
        area: initialData.area || '',
        apartmentName: initialData.apartmentName || '',
        landmark: initialData.landmark || '',
        city: initialData.city || '',
        state: initialData.state || '',
        pincode: initialData.pincode || '',
        country: initialData.country || 'India',
      });
    }
  }, [addressId, initialData]);

  const fetchAddress = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/address/${addressId}`);
      if (response.data?.success) {
        const addr = response.data.data;
        setFormData({
          label: addr.label || 'Home',
          fullAddress: addr.fullAddress || '',
          area: addr.area || '',
          apartmentName: addr.apartmentName || '',
          landmark: addr.landmark || '',
          city: addr.city || '',
          state: addr.state || '',
          pincode: addr.pincode || '',
          country: addr.country || 'India',
        });
      }
    } catch (error) {
      console.error('Fetch address error:', error);
      Alert.alert('Error', 'Failed to load address');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.fullAddress.trim()) {
      Alert.alert('Error', 'Please enter a full address');
      return;
    }

    setLoading(true);
    try {
      if (addressId) {
        // Update existing address
        const response = await api.put(`/address/edit-address/${addressId}`, {
          ...formData,
          latitude: initialData?.latitude || 0,
          longitude: initialData?.longitude || 0,
        });
        if (response.data?.success) {
          Alert.alert('Success', 'Address updated successfully');
          navigation.goBack();
        }
      } else {
        // Save new address
        const response = await api.post('/address/save-address', {
          ...formData,
          latitude: initialData?.latitude || 0,
          longitude: initialData?.longitude || 0,
        });
        if (response.data?.success) {
          Alert.alert('Success', 'Address saved successfully');
          navigation.goBack();
        }
      }
    } catch (error) {
      console.error('Save address error:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to save address');
    } finally {
      setLoading(false);
    }
  };

  if (loading && addressId) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Address</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Full Address *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Enter full address"
            placeholderTextColor="#94A3B8"
            value={formData.fullAddress}
            onChangeText={(text) => setFormData({ ...formData, fullAddress: text })}
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Area / Locality</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter area or locality"
            placeholderTextColor="#94A3B8"
            value={formData.area}
            onChangeText={(text) => setFormData({ ...formData, area: text })}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Apartment / Building Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter apartment or building name"
            placeholderTextColor="#94A3B8"
            value={formData.apartmentName}
            onChangeText={(text) => setFormData({ ...formData, apartmentName: text })}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Landmark</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter nearby landmark"
            placeholderTextColor="#94A3B8"
            value={formData.landmark}
            onChangeText={(text) => setFormData({ ...formData, landmark: text })}
          />
        </View>

        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
            <Text style={styles.label}>City</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter city"
              placeholderTextColor="#94A3B8"
              value={formData.city}
              onChangeText={(text) => setFormData({ ...formData, city: text })}
            />
          </View>

          <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
            <Text style={styles.label}>State</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter state"
              placeholderTextColor="#94A3B8"
              value={formData.state}
              onChangeText={(text) => setFormData({ ...formData, state: text })}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Pincode</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter pincode"
            placeholderTextColor="#94A3B8"
            value={formData.pincode}
            onChangeText={(text) => setFormData({ ...formData, pincode: text })}
            keyboardType="numeric"
          />
        </View>

        <TouchableOpacity
          style={[styles.saveButton, loading && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>Save Address</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F172A',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
  },
  saveButton: {
    backgroundColor: '#14A800',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 30,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});

export default EditAddressScreen;

