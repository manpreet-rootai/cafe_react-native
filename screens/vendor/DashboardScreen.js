import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import { logout } from '../../redux/slices/authSlice';

const DashboardScreen = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const [stats, setStats] = useState(null);
  const [receivedOrders, setReceivedOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [])
  );

  const loadStats = async () => {
    try {
      const response = await api.get('/vendor/dashboard');
      const data = response.data.data;
      setStats(data);
      setReceivedOrders(data.receivedOrders || []);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadStats();
  };

  const handleOrderAction = async (orderId, action) => {
    try {
      if (action === 'accept') {
        await api.patch(`/vendor/orders/${orderId}/status`, { status: 'accepted' });
        Alert.alert('Success', 'Order accepted');
      } else if (action === 'reject') {
        await api.patch(`/vendor/orders/${orderId}/status`, { status: 'cancelled' });
        Alert.alert('Success', 'Order rejected');
      }
      loadStats();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to update order');
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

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
            try {
              await api.post('/vendor/logout');
            } catch (error) {
              console.warn('Vendor logout API failed', error.response?.data || error.message);
            }
            await dispatch(logout());
            navigation.reset({
              index: 0,
              routes: [{ name: 'Auth' }],
            });
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
    >
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Dashboard</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.profileButton}
              onPress={() => navigation.navigate('Profile')}
            >
              <Ionicons name="person-circle-outline" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
              <Ionicons name="log-out-outline" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Ionicons name="receipt" size={30} color="#14A800" />
          <Text style={styles.statValue}>{stats?.todayOrders || 0}</Text>
          <Text style={styles.statLabel}>Today's Orders</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="cash" size={30} color="#4CAF50" />
          <Text style={styles.statValue}>${(stats?.todayRevenue || 0).toFixed(2)}</Text>
          <Text style={styles.statLabel}>Today's Revenue</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="time" size={30} color="#FFA500" />
          <Text style={styles.statValue}>{stats?.pendingOrders || 0}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="restaurant" size={30} color="#2196F3" />
          <Text style={styles.statValue}>{stats?.preparingOrders || 0}</Text>
          <Text style={styles.statLabel}>Preparing</Text>
        </View>
      </View>

      {receivedOrders.length > 0 && (
        <View style={styles.receivedOrdersSection}>
          <Text style={styles.sectionTitle}>Received Orders</Text>
          {receivedOrders.map((order) => (
            <View key={order._id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <View>
                  <Text style={styles.orderId}>Order #{order._id.slice(-6)}</Text>
                  <Text style={styles.customerName}>
                    {order.userId?.name || 'Customer'}
                  </Text>
                  <Text style={styles.orderTotal}>${order.totalPrice.toFixed(2)}</Text>
                </View>
                <View style={styles.orderActions}>
                  <TouchableOpacity
                    style={styles.acceptButton}
                    onPress={() => handleOrderAction(order._id, 'accept')}
                  >
                    <Ionicons name="checkmark-circle" size={24} color="#22C55E" />
                    <Text style={styles.acceptButtonText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.rejectButton}
                    onPress={() => handleOrderAction(order._id, 'reject')}
                  >
                    <Ionicons name="close-circle" size={24} color="#EF4444" />
                    <Text style={styles.rejectButtonText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity
                style={styles.viewDetailsButton}
                onPress={() => navigation.navigate('Orders', { screen: 'OrderDetail', params: { orderId: order._id } })}
              >
                <Text style={styles.viewDetailsText}>View Details</Text>
                <Ionicons name="chevron-forward" size={18} color="#14A800" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profileButton: {
    padding: 8,
  },
  logoutButton: {
    padding: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 15,
  },
  statCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    margin: '1.5%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 10,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
    textAlign: 'center',
  },
  receivedOrdersSection: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  orderCard: {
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
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderId: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  customerName: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  orderTotal: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#14A800',
  },
  orderActions: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptButton: {
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
  },
  acceptButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#22C55E',
    marginTop: 4,
  },
  rejectButton: {
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
  },
  rejectButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EF4444',
    marginTop: 4,
  },
  viewDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  viewDetailsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#14A800',
    marginRight: 4,
  },
});

export default DashboardScreen;

