import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  FlatList,
  Platform,
} from 'react-native';
import { useSelector } from 'react-redux';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

const ReservationsScreen = () => {
  const { user } = useSelector((state) => state.auth);

  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedTime, setSelectedTime] = useState(new Date());

  const [formData, setFormData] = useState({
    date: '',
    time: '',
    guests: '',
    specialRequests: '',
  });

  useEffect(() => {
    if (user?.role === 'customer') {
      loadReservations();
    }
  }, [user]);

  const loadReservations = async () => {
    try {
      const response = await api.get('/reservations');
      setReservations(response.data.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load reservations');
    }
  };

  const handleSubmit = async () => {
    if (!formData.date || !formData.time || !formData.guests) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    try {
      setLoading(true);
      await api.post('/reservations', formData);
      Alert.alert('Success', 'Reservation created!');
      setShowForm(false);
      loadReservations();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  // Date picker change
  const onDateChange = (event, date) => {
    setShowDatePicker(false);

    if (date) {
      setSelectedDate(date);
      const formatted = date.toISOString().split('T')[0];
      setFormData({ ...formData, date: formatted });
    }
  };

  // Time picker change
  const onTimeChange = (event, time) => {
    setShowTimePicker(false);

    if (time) {
      setSelectedTime(time);

      let hours = time.getHours();
      let minutes = time.getMinutes();

      if (minutes < 10) minutes = `0${minutes}`;

      const formattedTime = `${hours}:${minutes}`;
      setFormData({ ...formData, time: formattedTime });
    }
  };

  const renderReservation = ({ item }) => (
    <View style={styles.reservationCard}>
      <View style={styles.reservationHeader}>
        <Text style={styles.reservationDate}>
          {new Date(item.date).toLocaleDateString()} at {item.time}
        </Text>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(item.status) },
          ]}
        >
          <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
        </View>
      </View>
      <Text style={styles.reservationGuests}>{item.guests} Guests</Text>
      {item.specialRequests && (
        <Text style={styles.specialRequests}>{item.specialRequests}</Text>
      )}
    </View>
  );

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return '#4CAF50';
      case 'pending':
        return '#FFA500';
      case 'cancelled':
        return '#F44336';
      default:
        return '#999';
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Table Reservations</Text>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowForm(!showForm)}
        >
          <Ionicons name={showForm ? 'close' : 'add'} size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Reservation Form */}
      {showForm && (
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Make a Reservation</Text>

          {/* Date Picker */}
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => setShowDatePicker(true)}
          >
            <Ionicons name="calendar-outline" size={20} color="#14A800" />
            <Text style={styles.inputText}>
              {formData.date || 'Select Date'}
            </Text>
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

          {/* Time Picker */}
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => setShowTimePicker(true)}
          >
            <Ionicons name="time-outline" size={20} color="#14A800" />
            <Text style={styles.inputText}>
              {formData.time || 'Select Time'}
            </Text>
          </TouchableOpacity>

          {showTimePicker && (
            <DateTimePicker
              value={selectedTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onTimeChange}
            />
          )}

          {/* Guests */}
          <View style={styles.inputWrapper}>
            <Ionicons name="people-outline" size={20} color="#14A800" />
            <TextInput
              style={styles.input}
              placeholder="Number of Guests"
              keyboardType="numeric"
              value={formData.guests}
              onChangeText={(text) =>
                setFormData({ ...formData, guests: text })
              }
            />
          </View>

          {/* Requests */}
          <View style={[styles.inputWrapper, { alignItems: 'flex-start' }]}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={20}
              color="#14A800"
              style={{ marginTop: 10 }}
            />
            <TextInput
              style={[styles.input, { height: 80 }]}
              placeholder="Special Requests (optional)"
              multiline
              value={formData.specialRequests}
              onChangeText={(text) =>
                setFormData({ ...formData, specialRequests: text })
              }
            />
          </View>

          {/* Button */}
          <TouchableOpacity
            style={styles.submitButton}
            onPress={handleSubmit}
            disabled={loading}
          >
            <Ionicons name="restaurant-outline" size={20} color="#fff" />
            <Text style={styles.submitButtonText}>
              {loading ? 'Creating...' : 'Confirm Reservation'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Reservation List */}
      <FlatList
        data={reservations}
        renderItem={renderReservation}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
 container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#14A800',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 22,
    color: '#fff',
    fontWeight: 'bold',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    backgroundColor: '#fff',
    margin: 15,
    padding: 20,
    borderRadius: 16,
    elevation: 4,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#14A800',
    marginBottom: 20,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderColor: '#14A800',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 15,
  },
  inputText: {
    fontSize: 16,
    color: '#444',
    marginLeft: 10,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
  },
  submitButton: {
    backgroundColor: '#14A800',
    padding: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  listContent: {
    padding: 15,
  },
  reservationCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 15,
    marginBottom: 15,
  },
  reservationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reservationDate: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
  },
  reservationGuests: {
    marginTop: 5,
    fontSize: 15,
    color: '#555',
  },
  specialRequests: {
    fontSize: 14,
    color: '#777',
    marginTop: 4,
    fontStyle: 'italic',
  },
});
export default ReservationsScreen;

