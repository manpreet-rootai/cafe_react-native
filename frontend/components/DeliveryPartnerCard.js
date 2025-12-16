import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Linking } from 'react-native';
import SafeImage from './SafeImage';

/**
 * Delivery Partner Info Card
 * Shows partner details with call and message buttons
 */
const DeliveryPartnerCard = ({ partner, onCall, onMessage }) => {
  if (!partner) return null;

  const handleCall = () => {
    console.log('📞 DeliveryPartnerCard.handleCall - Phone:', partner.phone);
    
    if (partner.phone) {
      const phoneNumber = partner.phone.replace(/[^0-9+]/g, '');
      console.log('📞 Formatted phone number:', phoneNumber);
      
      Linking.openURL(`tel:${phoneNumber}`).catch((err) => {
        console.error('❌ Error calling:', err);
        if (onCall) onCall(err);
      });
    } else if (onCall) {
      console.warn('⚠️ Phone number not available for delivery partner');
      onCall(new Error('Phone number not available'));
    }
  };

  const profileImage = partner.profilePicture || partner.deliveryInfo?.profileImage;
  console.log('🖼️ DeliveryPartnerCard - Partner:', { 
    name: partner.name, 
    phone: partner.phone,
    profileImage,
    hasDeliveryInfo: !!partner.deliveryInfo
  });

  return (
    <View style={styles.card}>
      <View style={styles.partnerInfo}>
        <View style={styles.avatarContainer}>
          <SafeImage
            source={profileImage}
            style={styles.avatar}
            placeholder={
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={24} color="#F97316" />
              </View>
            }
          />
        </View>
        <View style={styles.partnerDetails}>
          <Text style={styles.partnerName}>{partner.name || 'Delivery Partner'}</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color="#FBBF24" />
            <Text style={styles.rating}>{partner.deliveryInfo?.rating?.toFixed(1) || '4.8'}</Text>
          </View>
          <Text style={styles.vehicleInfo}>
            {partner.deliveryInfo?.vehicleType || 'Vehicle'} • {partner.deliveryInfo?.vehicleNumber || 'N/A'}
          </Text>
        </View>
      </View>
      <View style={styles.actionButtons}>
        <TouchableOpacity style={styles.actionButton} onPress={handleCall}>
          <Ionicons name="call" size={20} color="#14A800" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={onMessage}>
          <Ionicons name="chatbubble-ellipses" size={20} color="#14A800" />
        </TouchableOpacity>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  partnerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarContainer: {
    marginRight: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#F97316',
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFF7ED',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#F97316',
  },
  partnerDetails: {
    flex: 1,
  },
  partnerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  rating: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginLeft: 4,
  },
  vehicleInfo: {
    fontSize: 12,
    color: '#64748B',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default DeliveryPartnerCard;

