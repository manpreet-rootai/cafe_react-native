import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSelector } from 'react-redux';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import { getSocket } from '../../config/socket';

const VendorReservationsScreen = () => {
  const { user } = useSelector((state) => state.auth);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const socket = getSocket();

  useEffect(() => {
    loadReservations();

    // Join restaurant room for real-time updates
    if (socket && user?._id) {
      socket.emit('joinRestaurantRoom', { restaurantId: user._id });
      socket.on('reservation_status_update', handleReservationUpdate);
    }

    return () => {
      if (socket) {
        socket.off('reservation_status_update', handleReservationUpdate);
      }
    };
  }, [user, socket]);

  const handleReservationUpdate = (data) => {
    if (data.reservation) {
      setReservations((prev) => {
        const index = prev.findIndex((r) => r._id === data.reservation._id);
        if (index >= 0) {
          const updated = [...prev];
          updated[index] = data.reservation;
          return updated;
        } else if (data.type === 'new') {
          return [data.reservation, ...prev];
        }
        return prev;
      });
    }
  };

  const loadReservations = async () => {
    try {
      setLoading(true);
      const response = await api.get('/reservations');
      if (response.data.success) {
        setReservations(response.data.data || []);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load reservations');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (reservationId, status) => {
    try {
      const response = await api.patch(`/reservations/${reservationId}/status`, { status });
      if (response.data.success) {
        setReservations((prev) =>
          prev.map((r) => (r._id === reservationId ? response.data.data : r))
        );
        Alert.alert('Success', `Reservation ${status}`);
      }
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to update reservation');
    }
  };

  const confirmStatusUpdate = (reservationId, status) => {
    const statusText = status === 'confirmed' ? 'confirm' : status === 'rejected' ? 'reject' : status;
    Alert.alert(
      `${statusText.charAt(0).toUpperCase() + statusText.slice(1)} Reservation`,
      `Are you sure you want to ${statusText} this reservation?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: statusText.charAt(0).toUpperCase() + statusText.slice(1),
          onPress: () => handleStatusUpdate(reservationId, status),
          style: status === 'rejected' ? 'destructive' : 'default',
        },
      ]
    );
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return '#14A800';
      case 'pending':
        return '#F97316';
      case 'cancelled':
      case 'rejected':
        return '#DC2626';
      case 'completed':
        return '#10B981';
      default:
        return '#64748B';
    }
  };

  const renderReservation = ({ item }) => (
    <View style={styles.reservationCard}>
      <View style={styles.reservationHeader}>
        <View style={styles.reservationInfo}>
          <Text style={styles.customerName}>
            {item.userId?.name || 'Customer'}
          </Text>
          <Text style={styles.reservationDate}>
            {new Date(item.date).toLocaleDateString()} at {item.time}
          </Text>
          <Text style={styles.reservationSeats}>
            {item.seats || item.guests} Seats
          </Text>
        </View>
        <View
          style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}
        >
          <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
        </View>
      </View>

      {item.userId?.phone && (
        <View style={styles.contactRow}>
          <Ionicons name="call-outline" size={16} color="#64748B" />
          <Text style={styles.contactText}>{item.userId.phone}</Text>
        </View>
      )}

      {item.specialNote && (
        <View style={styles.notesContainer}>
          <Text style={styles.notesLabel}>Special Note:</Text>
          <Text style={styles.notesText}>{item.specialNote}</Text>
        </View>
      )}

      {item.status === 'pending' && (
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.actionButton, styles.rejectButton]}
            onPress={() => confirmStatusUpdate(item._id, 'rejected')}
          >
            <Ionicons name="close-circle" size={18} color="#fff" />
            <Text style={styles.actionButtonText}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.confirmButton]}
            onPress={() => confirmStatusUpdate(item._id, 'confirmed')}
          >
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <Text style={styles.actionButtonText}>Accept</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reservations</Text>
        <Text style={styles.headerSubtitle}>
          {reservations.filter((r) => r.status === 'pending').length} Pending
        </Text>
      </View>

      <FlatList
        data={reservations}
        renderItem={renderReservation}
        keyExtractor={(item) => item._id?.toString() || Math.random().toString()}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={64} color="#CBD5E1" />
            <Text style={styles.emptyText}>No reservations yet</Text>
          </View>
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#14A800',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  listContent: {
    padding: 16,
  },
  reservationCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  reservationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reservationInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  reservationDate: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 4,
  },
  reservationSeats: {
    fontSize: 14,
    color: '#14A800',
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  contactText: {
    fontSize: 14,
    color: '#64748B',
    marginLeft: 8,
  },
  notesContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  notesText: {
    fontSize: 14,
    color: '#0F172A',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  rejectButton: {
    backgroundColor: '#DC2626',
  },
  confirmButton: {
    backgroundColor: '#14A800',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#64748B',
    marginTop: 16,
  },
});

export default VendorReservationsScreen;

