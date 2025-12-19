import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  FlatList,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as SecureStore from 'expo-secure-store';
import api, { applyAuthorizationHeader } from '../../config/api';

const ReservationsScreen = () => {
  const { user, token } = useSelector((state) => state.auth);

  const [reservations, setReservations] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showRestaurantPicker, setShowRestaurantPicker] = useState(false);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedTime, setSelectedTime] = useState(new Date());

  const [formData, setFormData] = useState({
    restaurantId: '',
    date: '',
    time: '',
    seats: '',
    specialNote: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [detailReservation, setDetailReservation] = useState(null);

  useEffect(() => {
    if (token) {
      applyAuthorizationHeader(token);
    }
  }, [token]);

  useEffect(() => {
    if (user?.role === 'customer') {
      // Wait a bit to ensure token is loaded from SecureStore
      const timer = setTimeout(() => {
      loadReservations();
      loadRestaurants();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [user?.role]);

  const loadRestaurants = async () => {
    try {
      const response = await api.get('/restaurants');
      if (response.data.success) {
        setRestaurants(response.data.data || []);
      }
    } catch (error) {
      if (error?.response?.status !== 401) {
      Alert.alert('Error', 'Unable to load restaurants. Please try again.');
      }
    }
  };

  const loadReservations = async () => {
    try {
      // Ensure token is available - check SecureStore if not in Redux
      let authToken = token;
      if (!authToken) {
        try {
          authToken = await SecureStore.getItemAsync('token');
        } catch (e) {
          console.warn('Could not get token from SecureStore:', e);
        }
      }

      if (!authToken) {
        console.warn('No token available for reservations');
        return;
      }

      // Apply token to headers for this request (in addition to interceptor)
      applyAuthorizationHeader(authToken);
      const response = await api.get('/reservations', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (response.data?.data) {
        setReservations(response.data.data);
      } else if (response.data) {
        setReservations(response.data);
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        console.warn('Unauthorized access to reservations - token may be expired');
      } else {
        console.error('Error loading reservations:', error);
        if (error?.response?.status !== 401) {
          Alert.alert('Error', 'Failed to load reservations. Please try again.');
        }
      }
    }
  };

  const openReservationDetail = (reservation) => {
    setDetailReservation(reservation);
  };

  const onDateChange = (_, date) => {
    setShowDatePicker(false);
    if (date) {
      setSelectedDate(date);
      const formatted = date.toISOString().split('T')[0];
      setFormData((prev) => ({ ...prev, date: formatted }));
      setFormError('');
    }
  };

  const onTimeChange = (_, time) => {
    setShowTimePicker(false);
    if (time) {
      setSelectedTime(time);
      const hours = `${time.getHours()}`.padStart(2, '0');
      const minutes = `${time.getMinutes()}`.padStart(2, '0');
      setFormData((prev) => ({ ...prev, time: `${hours}:${minutes}` }));
      setFormError('');
    }
  };

  const handleRestaurantSelect = (restaurant) => {
    setSelectedRestaurant(restaurant);
    setFormData((prev) => ({
      ...prev,
      restaurantId: restaurant._id || restaurant.id,
    }));
    setShowRestaurantPicker(false);
    setFormError('');
  };

  const handleSubmit = async () => {
    if (!formData.restaurantId || !formData.date || !formData.time || !formData.seats) {
      setFormError('Please select a restaurant and fill all required fields.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        restaurantId: formData.restaurantId,
        date: formData.date,
        time: formData.time,
        seats: parseInt(formData.seats, 10) || 1,
        specialNote: formData.specialNote?.trim(),
      };
      await api.post('/reservations', payload);
      Alert.alert('Success', 'Reservation created successfully!');
      setShowForm(false);
      setSelectedRestaurant(null);
      setFormData({
        restaurantId: '',
        date: '',
        time: '',
        seats: '',
        specialNote: '',
      });
      loadReservations();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const renderReservation = ({ item }) => (
    <TouchableOpacity style={styles.reservationCard} onPress={() => openReservationDetail(item)}>
      <View style={styles.reservationHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.reservationDate}>
            {new Date(item.date).toLocaleDateString()} • {item.time}
          </Text>
          <Text style={styles.reservationSeats}>{item.seats || item.guests} Seats</Text>
          {item.restaurantId && typeof item.restaurantId === 'object' && (
            <Text style={styles.reservationRestaurant}>
              {item.restaurantId.vendorInfo?.cafeName || item.restaurantId.name || 'Restaurant'}
            </Text>
          )}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.statusText}>{item.status?.toUpperCase()}</Text>
        </View>
      </View>
      {(item.specialNote || item.specialRequests) && (
        <Text style={styles.reservationNote}>{item.specialNote || item.specialRequests}</Text>
      )}
    </TouchableOpacity>
  );

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return '#14A800';
      case 'pending':
        return '#F97316';
      case 'rejected':
      case 'cancelled':
        return '#DC2626';
      case 'completed':
        return '#0EA5E9';
      default:
        return '#94A3B8';
    }
  };

  const restaurantOptions = useMemo(
    () =>
      restaurants.map((restaurant) => ({
        id: restaurant._id || restaurant.id,
        name: restaurant.name || restaurant.vendorInfo?.cafeName || 'Restaurant',
        address:
          restaurant.vendorInfo?.address ||
          restaurant.vendorInfo?.location ||
          restaurant.address ||
          '',
        seats: restaurant.vendorInfo?.seatingCapacity,
        raw: restaurant,
      })),
    [restaurants]
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Table Reservations</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => setShowForm((prev) => !prev)}>
          <Ionicons name={showForm ? 'close' : 'add'} size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {showForm && (
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Make a Reservation</Text>

          {/* Restaurant Picker */}
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => {
              if (!restaurantOptions.length) {
                Alert.alert('Restaurants not available', 'Please try again later.');
                return;
              }
              setShowRestaurantPicker((prev) => !prev);
            }}
          >
            <Ionicons name="restaurant-outline" size={20} color="#14A800" />
            <View style={styles.selectButton}>
              <Text
                style={
                  selectedRestaurant ? styles.selectValueText : styles.selectPlaceholderText
                }
              >
                {selectedRestaurant
                  ? selectedRestaurant.name || selectedRestaurant.vendorInfo?.cafeName
                  : 'Select Restaurant'}
              </Text>
              <Ionicons name={showRestaurantPicker ? 'chevron-up' : 'chevron-down'} size={18} color="#14A800" />
            </View>
          </TouchableOpacity>

          {showRestaurantPicker && (
            <View style={styles.restaurantPicker}>
              <ScrollView nestedScrollEnabled>
                {restaurantOptions.map((option) => (
                  <TouchableOpacity
                    key={option.id}
                    style={styles.restaurantOption}
                    onPress={() => handleRestaurantSelect(option.raw)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.restaurantOptionName}>{option.name}</Text>
                      {option.address ? (
                        <Text style={styles.restaurantOptionAddress} numberOfLines={1}>
                          {option.address}
                        </Text>
                      ) : null}
                    </View>
                    {selectedRestaurant &&
                      (selectedRestaurant._id || selectedRestaurant.id) === option.id && (
                        <Ionicons name="checkmark-circle" size={20} color="#14A800" />
                      )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Date Field */}
          <TouchableOpacity style={styles.inputWrapper} onPress={() => setShowDatePicker(true)}>
            <Ionicons name="calendar-outline" size={20} color="#14A800" />
            <Text style={styles.inputValue}>{formData.date || 'Select Date'}</Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date()}
              onChange={onDateChange}
            />
          )}

          {/* Time Field */}
          <TouchableOpacity style={styles.inputWrapper} onPress={() => setShowTimePicker(true)}>
            <Ionicons name="time-outline" size={20} color="#14A800" />
            <Text style={styles.inputValue}>{formData.time || 'Select Time'}</Text>
          </TouchableOpacity>
          {showTimePicker && (
            <DateTimePicker
              value={selectedTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onTimeChange}
            />
          )}

          {/* Seats */}
          <View style={styles.inputWrapper}>
            <Ionicons name="people-outline" size={20} color="#14A800" />
            <TextInput
              style={styles.textInput}
              placeholder="Number of seats"
              keyboardType="numeric"
              value={formData.seats}
              onChangeText={(text) => {
                setFormData((prev) => ({ ...prev, seats: text }));
                setFormError('');
              }}
            />
          </View>

          {/* Special Note */}
          <View style={[styles.inputWrapper, styles.multilineWrapper]}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={20}
              color="#14A800"
              style={{ marginTop: 8 }}
            />
            <TextInput
              style={styles.multilineInput}
              placeholder="Special note (optional)"
              multiline
              numberOfLines={3}
              value={formData.specialNote}
              onChangeText={(text) =>
                setFormData((prev) => ({
                  ...prev,
                  specialNote: text,
                }))
              }
            />
          </View>

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}

          <TouchableOpacity
            style={[styles.submitButton, submitting && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            <Ionicons name="checkmark-circle" size={20} color="#fff" />
            <Text style={styles.submitButtonText}>
              {submitting ? 'Saving...' : 'Confirm Reservation'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={reservations}
        keyExtractor={(item) => item._id?.toString() || item.id}
        renderItem={renderReservation}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color="#CBD5F5" />
            <Text style={styles.emptyTitle}>No reservations yet</Text>
            <Text style={styles.emptySubtitle}>Tap the + button to reserve a table</Text>
          </View>
        }
      />

      <Modal
        visible={!!detailReservation}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailReservation(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reservation details</Text>
              <TouchableOpacity onPress={() => setDetailReservation(null)}>
                <Ionicons name="close" size={24} color="#0F172A" />
              </TouchableOpacity>
            </View>
            {detailReservation && (
              <>
                <Text style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Restaurant: </Text>
                  <Text style={styles.modalValue}>
                    {typeof detailReservation.restaurantId === 'object'
                      ? detailReservation.restaurantId.vendorInfo?.cafeName ||
                        detailReservation.restaurantId.name ||
                        'Restaurant'
                      : 'Restaurant'}
                  </Text>
                </Text>
                <Text style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Date & Time: </Text>
                  <Text style={styles.modalValue}>
                    {new Date(detailReservation.date).toLocaleDateString()} • {detailReservation.time}
                  </Text>
                </Text>
                <Text style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Seats: </Text>
                  <Text style={styles.modalValue}>{detailReservation.seats || detailReservation.guests}</Text>
                </Text>
                <Text style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Status: </Text>
                  <Text style={[styles.modalValue, { color: getStatusColor(detailReservation.status) }]}>
                    {detailReservation.status?.toUpperCase()}
                  </Text>
                </Text>
                {detailReservation.specialNote ? (
                  <Text style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Special note: </Text>
                    <Text style={styles.modalValue}>{detailReservation.specialNote}</Text>
                  </Text>
                ) : null}
              </>
            )}
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 18,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  formTitle: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
  },
  selectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: 12,
  },
  selectValueText: {
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '600',
  },
  selectPlaceholderText: {
    fontSize: 16,
    color: '#94A3B8',
  },
  restaurantPicker: {
    maxHeight: 200,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginBottom: 12,
  },
  restaurantOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  restaurantOptionName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  restaurantOptionAddress: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  inputValue: {
    marginLeft: 12,
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '600',
  },
  textInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#0F172A',
  },
  multilineWrapper: {
    alignItems: 'flex-start',
  },
  multilineInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    color: '#0F172A',
    minHeight: 70,
    textAlignVertical: 'top',
  },
  formError: {
    color: '#DC2626',
    fontSize: 13,
    marginBottom: 12,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#14A800',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
  },
  reservationCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  reservationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  reservationDate: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  reservationSeats: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
  },
  reservationRestaurant: {
    fontSize: 14,
    color: '#14A800',
    marginTop: 4,
    fontWeight: '600',
  },
  reservationNote: {
    fontSize: 14,
    color: '#475569',
    marginTop: 10,
    fontStyle: 'italic',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalRow: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  modalLabel: {
    fontWeight: '600',
    color: '#0F172A',
  },
  modalValue: {
    color: '#475569',
    fontWeight: '500',
  },
});

export default ReservationsScreen;

