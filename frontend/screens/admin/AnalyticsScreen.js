import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import api from '../../config/api';
import { getSocket } from '../../config/socket';

const AnalyticsScreen = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
    
    // Set up real-time analytics updates via Socket.IO
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.on('analyticsUpdate', (data) => {
        // Refresh analytics when order is created or status changes
        loadAnalytics();
      });
    }
    
    return () => {
      if (socket) {
        socket.off('analyticsUpdate');
      }
    };
  }, []);

  const loadAnalytics = async () => {
    try {
      const response = await api.get('/admin/analytics');
      setAnalytics(response.data.data);
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Analytics</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Revenue</Text>
        <Text style={styles.bigNumber}>${(analytics?.revenue || 0).toFixed(2)}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Total Orders</Text>
        <Text style={styles.bigNumber}>{analytics?.orderCount || 0}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Orders by Status</Text>
        {analytics?.ordersByStatus?.map((item) => (
          <View key={item._id} style={styles.statRow}>
            <Text style={styles.statLabel}>{item._id.replace('_', ' ')}</Text>
            <Text style={styles.statValue}>{item.count}</Text>
          </View>
        ))}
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
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  bigNumber: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#14A800',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  statLabel: {
    fontSize: 16,
    color: '#666',
    textTransform: 'capitalize',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
});

export default AnalyticsScreen;

