import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Delivery Status Card
 * Shows status, ETA, distance with progress bar
 */
const DeliveryStatusCard = ({ status, eta, distance, progress = 0 }) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'out_for_delivery':
        return { label: 'On The Way', color: '#14A800', icon: 'location' };
      case 'arriving':
        return { label: 'Arriving Soon', color: '#F97316', icon: 'time' };
      case 'delivered':
        return { label: 'Delivered', color: '#10B981', icon: 'checkmark-circle' };
      default:
        return { label: 'Preparing', color: '#64748B', icon: 'restaurant' };
    }
  };

  const config = getStatusConfig();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.statusIndicator, { backgroundColor: config.color }]}>
          <Ionicons name={config.icon} size={20} color="#fff" />
        </View>
        <View style={styles.statusTextContainer}>
          <Text style={styles.statusLabel}>Status: {config.label}</Text>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Live</Text>
          </View>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Ionicons name="time-outline" size={18} color="#64748B" />
          <Text style={styles.statValue}>{eta || '--'}</Text>
          <Text style={styles.statLabel}>ETA</Text>
        </View>
        <View style={styles.statItem}>
          <Ionicons name="location-outline" size={18} color="#64748B" />
          <Text style={styles.statValue}>{distance || '--'}</Text>
          <Text style={styles.statLabel}>Distance</Text>
        </View>
      </View>

      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: config.color }]} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusIndicator: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statusTextContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#14A800',
    marginRight: 4,
  },
  liveText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#14A800',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  statItem: {
    alignItems: 'center',

  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  progressContainer: {
    marginTop: 8,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});

export default DeliveryStatusCard;


