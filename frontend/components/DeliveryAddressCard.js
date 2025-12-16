import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Delivery Address Card
 * Shows delivery destination address
 */
const DeliveryAddressCard = ({ address, phone }) => {
  if (!address) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.dot} />
        <Text style={styles.label}>Delivery Address</Text>
      </View>
      <Text style={styles.address}>{address}</Text>
      {phone && (
        <View style={styles.phoneRow}>
          <Ionicons name="call-outline" size={16} color="#64748B" />
          <Text style={styles.phone}>{phone}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F97316',
    marginRight: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  address: {
    fontSize: 15,
    fontWeight: '500',
    color: '#0F172A',
    lineHeight: 22,
    marginBottom: 8,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  phone: {
    fontSize: 14,
    color: '#64748B',
    marginLeft: 6,
  },
});

export default DeliveryAddressCard;

