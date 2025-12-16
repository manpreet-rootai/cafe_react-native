import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import api from '../../config/api';

const discountTypes = [
  { label: 'Percentage (%)', value: 'percentage' },
  { label: 'Flat Amount ($)', value: 'fixed' },
  { label: 'Buy One Get One', value: 'buy_one_get_one' },
];

const getDateString = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
};

const AddEditOfferScreen = ({ route, navigation }) => {
  const { offer } = route.params || {};
  const isEditing = Boolean(offer);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    discountType: 'percentage',
    discountValue: '',
    code: '',
    validFrom: getDateString(new Date()),
    validUntil: getDateString(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
    minOrderAmount: '',
    isActive: true,
  });

  useEffect(() => {
    if (offer) {
      setFormData({
        title: offer.title || '',
        description: offer.description || '',
        discountType: offer.discountType || 'percentage',
        discountValue: offer.discountValue?.toString() || '',
        code: offer.code || '',
        validFrom: getDateString(offer.validFrom) || getDateString(new Date()),
        validUntil: getDateString(offer.validUntil) || getDateString(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
        minOrderAmount: offer.minOrderAmount?.toString() || '',
        isActive: offer.isActive ?? true,
      });
    }
  }, [offer]);

  const handleChange = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    if (!formData.title.trim()) {
      Alert.alert('Validation', 'Title is required');
      return;
    }
    if (!formData.discountValue) {
      Alert.alert('Validation', 'Discount value is required');
      return;
    }
    if (!formData.validFrom || !formData.validUntil) {
      Alert.alert('Validation', 'Valid from and until dates are required');
      return;
    }

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      discountType: formData.discountType,
      discountValue: parseFloat(formData.discountValue),
      code: formData.code ? formData.code.toUpperCase().trim() : undefined,
      validFrom: formData.validFrom,
      validUntil: formData.validUntil,
      minOrderAmount: formData.minOrderAmount ? parseFloat(formData.minOrderAmount) : 0,
      isActive: formData.isActive,
    };

    setLoading(true);
    try {
      if (isEditing) {
        await api.put(`/vendor/offers/${offer._id}`, payload);
        Alert.alert('Success', 'Offer updated successfully');
      } else {
        await api.post('/vendor/offers', payload);
        Alert.alert('Success', 'Offer created successfully');
      }
      navigation.goBack();
    } catch (error) {
      console.error('Error saving offer:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to save offer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditing ? 'Edit Offer' : 'Create Offer'}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.label}>Title *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter offer title"
            value={formData.title}
            onChangeText={(text) => handleChange('title', text)}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Describe your offer"
            value={formData.description}
            onChangeText={(text) => handleChange('description', text)}
            multiline
          />

          <Text style={styles.label}>Discount Type</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={formData.discountType}
              onValueChange={(value) => handleChange('discountType', value)}
            >
              {discountTypes.map((type) => (
                <Picker.Item key={type.value} label={type.label} value={type.value} />
              ))}
            </Picker>
          </View>

          {formData.discountType !== 'buy_one_get_one' && (
            <>
              <Text style={styles.label}>Discount Value *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 10"
                keyboardType="numeric"
                value={formData.discountValue}
                onChangeText={(text) => handleChange('discountValue', text)}
              />
            </>
          )}

          <Text style={styles.label}>Offer Code</Text>
          <TextInput
            style={styles.input}
            placeholder="Optional code (AUTO10)"
            autoCapitalize="characters"
            value={formData.code}
            onChangeText={(text) => handleChange('code', text)}
          />

          <Text style={styles.label}>Valid From *</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={formData.validFrom}
            onChangeText={(text) => handleChange('validFrom', text)}
          />

          <Text style={styles.label}>Valid Until *</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={formData.validUntil}
            onChangeText={(text) => handleChange('validUntil', text)}
          />

          <Text style={styles.label}>Minimum Order Amount</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 50"
            keyboardType="numeric"
            value={formData.minOrderAmount}
            onChangeText={(text) => handleChange('minOrderAmount', text)}
          />

          <View style={styles.switchRow}>
            <Text style={styles.label}>Active Offer</Text>
            <Switch
              value={formData.isActive}
              onValueChange={(value) => handleChange('isActive', value)}
              trackColor={{ false: '#cbd5f5', true: '#86efac' }}
              thumbColor={formData.isActive ? '#14A800' : '#f4f3f4'}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.submitButton, loading && styles.disabledButton]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>{isEditing ? 'Update Offer' : 'Create Offer'}</Text>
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
  header: {
    backgroundColor: '#14A800',
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 6,
  },
  headerSpacer: {
    width: 32,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  content: {
    padding: 20,
    paddingBottom: 60,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F172A',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  pickerContainer: {
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  submitButton: {
    marginTop: 24,
    backgroundColor: '#14A800',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#14A800',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  disabledButton: {
    opacity: 0.7,
  },
  submitText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});

export default AddEditOfferScreen;


