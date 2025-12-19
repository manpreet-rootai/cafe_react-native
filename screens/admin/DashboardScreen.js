import React, { useCallback, useEffect, useState } from 'react';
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
import { getSocket } from '../../config/socket';

const AdminDashboardScreen = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifiedCounts, setVerifiedCounts] = useState({ verified: 0, unverified: 0 });
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadStats();
    
    // Set up real-time order updates via socket
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.on('orderStatusUpdate', (data) => {
        // Refresh stats when order status changes
        loadStats();
      });
      
      socket.on('newOrder', (data) => {
        // Refresh stats when new order is created
        loadStats();
      });
      
      socket.on('analyticsUpdate', (data) => {
        // Refresh stats when analytics update (order created/status changed)
        loadStats();
      });
    }
    
    return () => {
      if (socket) {
        socket.off('orderStatusUpdate');
        socket.off('newOrder');
        socket.off('analyticsUpdate');
      }
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [])
  );

  const loadStats = async () => {
    try {
      const response = await api.get('/admin/dashboard');
      setStats(response.data.data.stats);
      try {
        const usersRes = await api.get('/admin/users');
        const users = usersRes.data?.data || [];
        const verified = users.filter((u) => u.isEmailVerified).length;
        const unverified = users.length - verified;
        setVerifiedCounts({ verified, unverified });
      } catch {
        setVerifiedCounts({ verified: 0, unverified: 0 });
      }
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
          <Text style={styles.headerTitle}>Admin Dashboard</Text>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Ionicons name="people" size={30} color="#14A800" />
          <Text style={styles.statValue}>{stats?.totalUsers || 0}</Text>
          <Text style={styles.statLabel}>Users</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="business" size={30} color="#4CAF50" />
          <Text style={styles.statValue}>{stats?.totalVendors || 0}</Text>
          <Text style={styles.statLabel}>Vendors</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="bicycle" size={30} color="#2196F3" />
          <Text style={styles.statValue}>{stats?.totalDelivery || 0}</Text>
          <Text style={styles.statLabel}>Delivery Partners</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="receipt" size={30} color="#9C27B0" />
          <Text style={styles.statValue}>{stats?.totalOrders || 0}</Text>
          <Text style={styles.statLabel}>Total Orders</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="cash" size={30} color="#FFA500" />
          <Text style={styles.statValue}>${(stats?.totalRevenue || 0).toFixed(2)}</Text>
          <Text style={styles.statLabel}>Total Revenue</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="restaurant" size={30} color="#f44336" />
          <Text style={styles.statValue}>{stats?.totalMenuItems || 0}</Text>
          <Text style={styles.statLabel}>Menu Items</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="checkmark-circle" size={30} color="#22C55E" />
          <Text style={styles.statValue}>{verifiedCounts.verified}</Text>
          <Text style={styles.statLabel}>Verified Emails</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="close-circle" size={30} color="#F97316" />
          <Text style={styles.statValue}>{verifiedCounts.unverified}</Text>
          <Text style={styles.statLabel}>Unverified Emails</Text>
        </View>
      </View>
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
});

export default AdminDashboardScreen;

