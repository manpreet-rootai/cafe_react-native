import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { fetchOrders } from '../../redux/slices/orderSlice';
import { logout } from '../../redux/slices/authSlice';
import {
  fetchPickupRequests,
  respondPickupRequest,
} from '../../redux/slices/deliverySlice';
import { Ionicons } from '@expo/vector-icons';

const DeliveryOrdersScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const nav = useNavigation();
  const { orders, loading } = useSelector((state) => state.orders);
  const {
    pickupRequests,
    loadingRequests,
    responding,
  } = useSelector((state) => state.delivery);

  const pendingPickupRequests = pickupRequests.filter(
    (request) => request.status === 'pending'
  );

  useEffect(() => {
    loadOrders();
    dispatch(fetchPickupRequests());
  }, []);

  const loadOrders = () => {
    dispatch(fetchOrders());
  };

  const handleRespond = async (requestId, action) => {
    try {
      await dispatch(respondPickupRequest({ requestId, action })).unwrap();
      dispatch(fetchPickupRequests());
      dispatch(fetchOrders());
      Alert.alert('Success', `Request ${action}ed successfully`);
    } catch (error) {
      Alert.alert('Error', error || 'Unable to update request');
    }
  };

  const renderPickupRequests = () => (
    <View style={styles.requestSection}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Incoming Pickup Requests</Text>
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={() => dispatch(fetchPickupRequests())}
        >
          <Ionicons name="refresh" size={20} color="#14A800" />
        </TouchableOpacity>
      </View>
      {loadingRequests ? (
        <ActivityIndicator color="#14A800" style={{ marginVertical: 16 }} />
      ) : pendingPickupRequests.length === 0 ? (
        <View style={styles.emptyRequest}>
          <Ionicons name="notifications-outline" size={28} color="#94A3B8" />
          <Text style={styles.emptyRequestText}>No new requests</Text>
        </View>
      ) : (
        pendingPickupRequests.map((request) => (
          <View key={request._id} style={styles.requestCard}>
            <View style={styles.requestHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.requestTitle}>
                  {request.vendorId?.vendorInfo?.cafeName || request.vendorId?.name}
                </Text>
                <Text style={styles.requestSubtitle}>
                  Order #{request.orderId?._id?.slice(-6)}
                </Text>
              </View>
              <Text style={styles.requestStatus}>{request.status.toUpperCase()}</Text>
            </View>
            {request.message ? (
              <Text style={styles.requestMessage}>{request.message}</Text>
            ) : null}
            <View style={styles.requestActions}>
              <TouchableOpacity
                style={[styles.requestButton, styles.rejectButton]}
                onPress={() => handleRespond(request._id, 'reject')}
                disabled={responding}
              >
                <Text style={[styles.requestButtonText, styles.rejectText]}>Reject</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.requestButton, styles.acceptButton]}
                onPress={() => handleRespond(request._id, 'accept')}
                disabled={responding}
              >
                <Text style={styles.requestButtonText}>Accept</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </View>
  );

  const renderHeader = () => (
    <View>
      {renderPickupRequests()}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Active Deliveries</Text>
      </View>
    </View>
  );

  const renderOrder = ({ item }) => (
    <TouchableOpacity
      style={styles.orderCard}
      onPress={() => navigation.navigate('OrderDetail', { orderId: item._id })}
    >
      <View style={styles.orderHeader}>
        <Text style={styles.orderId}>Order #{item._id.slice(-6)}</Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.statusText}>{item.status.replace('_', ' ').toUpperCase()}</Text>
        </View>
      </View>
      <Text style={styles.address}>{item.deliveryAddress}</Text>
      {item.ratings?.delivery && (
        <View style={styles.ratingContainer}>
          <Ionicons name="star" size={16} color="#FFB800" />
          <Text style={styles.ratingText}>
            Delivery Rating: {item.ratings.delivery.toFixed(1)}/5.0
          </Text>
          {item.ratings.comment && (
            <Text style={styles.ratingComment} numberOfLines={1}>
              "{item.ratings.comment}"
            </Text>
          )}
        </View>
      )}
      <Text style={styles.total}>${item.totalPrice.toFixed(2)}</Text>
      <View style={styles.orderActions}>
        <TouchableOpacity
          style={styles.trackPill}
          onPress={() => navigation.navigate('DriverTracking', { orderId: item._id })}
        >
          <Ionicons name="navigate" size={16} color="#fff" />
          <Text style={styles.trackPillText}>Track</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.detailPill}
          onPress={() => navigation.navigate('OrderDetail', { orderId: item._id })}
        >
          <Ionicons name="receipt-outline" size={16} color="#14A800" />
          <Text style={styles.detailPillText}>Details</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  const getStatusColor = (status) => {
    switch (status) {
      case 'out_for_delivery':
        return '#9C27B0';
      case 'delivered':
        return '#4CAF50';
      default:
        return '#666';
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await dispatch(logout());
            nav.reset({
              index: 0,
              routes: [{ name: 'Auth' }],
            });
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Assigned Orders</Text>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
      <FlatList
        data={orders}
        renderItem={renderOrder}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadOrders} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No assigned orders</Text>
          </View>
        }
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
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  logoutButton: {
    padding: 8,
  },
  listContent: {
    padding: 15,
    paddingBottom: 30,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderId: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  address: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#FFF9E6',
    borderRadius: 8,
    gap: 6,
    flexWrap: 'wrap',
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  ratingComment: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
    flex: 1,
  },
  total: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#14A800',
  },
  orderActions: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 12,
  },
  trackPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#14A800',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  trackPillText: {
    color: '#fff',
    fontWeight: '600',
  },
  detailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#14A800',
  },
  detailPillText: {
    color: '#14A800',
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
  },
  requestSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  refreshButton: {
    padding: 6,
  },
  emptyRequest: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  emptyRequestText: {
    marginTop: 8,
    color: '#94A3B8',
    fontWeight: '600',
  },
  requestCard: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    backgroundColor: '#F8FAFC',
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  requestTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  requestSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  requestStatus: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0EA5E9',
  },
  requestMessage: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 12,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 10,
  },
  requestButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  rejectButton: {
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  acceptButton: {
    backgroundColor: '#14A800',
  },
  requestButtonText: {
    fontWeight: '700',
    color: '#fff',
  },
  rejectText: {
    color: '#EF4444',
  },
});

export default DeliveryOrdersScreen;

