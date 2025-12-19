import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrder, updateOrderStatus } from '../../redux/slices/orderSlice';
import { Ionicons } from '@expo/vector-icons';

const DeliveryOrderDetailScreen = ({ route, navigation }) => {
  const { orderId } = route.params;
  const dispatch = useDispatch();
  const { currentOrder, loading } = useSelector((state) => state.orders);

  useEffect(() => {
    dispatch(fetchOrder(orderId));
  }, [orderId]);

  const handleStatusUpdate = async (status) => {
    try {
      await dispatch(updateOrderStatus({ orderId, status })).unwrap();
      Alert.alert('Success', 'Order status updated');
    } catch (error) {
      Alert.alert('Error', error || 'Failed to update status');
    }
  };

  const handlePickupOrder = async () => {
    try {
      await dispatch(updateOrderStatus({ orderId, status: 'out_for_delivery' })).unwrap();
      Alert.alert('Success', 'Order marked as picked up');
      navigation.navigate('DriverTracking', { orderId });
    } catch (error) {
      Alert.alert('Error', error || 'Failed to update status');
    }
  };

  if (loading || !currentOrder) {
    return (
      <View style={styles.centerContainer}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const getNextStatus = () => {
    switch (currentOrder.status) {
      case 'out_for_delivery':
        return 'delivered';
      default:
        return null;
    }
  };

  const renderStars = (value = 0) => {
    const stars = [];
    for (let i = 1; i <= 5; i += 1) {
      const icon = value >= i ? 'star' : value >= i - 0.5 ? 'star-half' : 'star-outline';
      stars.push(<Ionicons key={i} name={icon} size={18} color="#FFB703" />);
    }
    return <View style={styles.starRow}>{stars}</View>;
  };

  const nextStatus = getNextStatus();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order #{currentOrder._id.slice(-6)}</Text>
        <Text style={styles.status}>Status: {currentOrder.status.replace('_', ' ')}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Delivery Address</Text>
        <Text style={styles.address}>{currentOrder.deliveryAddress}</Text>
        <Text style={styles.phone}>{currentOrder.deliveryPhone}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Items</Text>
        {currentOrder.items.map((item, index) => (
          <View key={index} style={styles.orderItem}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.itemQuantity}>x{item.quantity}</Text>
          </View>
        ))}
      </View>

      {currentOrder.ratings?.delivery && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer Rating</Text>
          <View style={styles.ratingCard}>
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={24} color="#FFB800" />
              <Text style={styles.ratingValue}>
                Delivery: {currentOrder.ratings.delivery.toFixed(1)}/5.0
              </Text>
            </View>
            {currentOrder.ratings.comment && (
              <View style={styles.ratingCommentContainer}>
                <Text style={styles.ratingCommentLabel}>Comment:</Text>
                <Text style={styles.ratingComment}>{currentOrder.ratings.comment}</Text>
              </View>
            )}
            {currentOrder.ratings.ratedAt && (
              <Text style={styles.ratingDate}>
                Rated on {new Date(currentOrder.ratings.ratedAt).toLocaleDateString()}
              </Text>
            )}
          </View>
        </View>
      )}

      {currentOrder.status === 'ready' && (
        <TouchableOpacity
          style={styles.pickupButton}
          onPress={handlePickupOrder}
        >
          <Ionicons name="cube-outline" size={24} color="#fff" />
          <Text style={styles.pickupButtonText}>Mark as Picked Up</Text>
        </TouchableOpacity>
      )}

      {currentOrder.status === 'out_for_delivery' && (
        <TouchableOpacity
          style={styles.trackButton}
          onPress={() => navigation.navigate('DriverTracking', { orderId: orderId })}
        >
          <Ionicons name="navigate" size={24} color="#fff" />
          <Text style={styles.trackButtonText}>Start Tracking</Text>
        </TouchableOpacity>
      )}

      {nextStatus && (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleStatusUpdate(nextStatus)}
        >
          <Text style={styles.actionButtonText}>Mark as DELIVERED</Text>
        </TouchableOpacity>
      )}

      {currentOrder.ratings?.ratedAt && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer Feedback</Text>
          <View style={styles.ratingRow}>
            <Text style={styles.ratingLabel}>Food</Text>
            {renderStars(currentOrder.ratings.food ?? 0)}
          </View>
          <View style={styles.ratingRow}>
            <Text style={styles.ratingLabel}>Delivery</Text>
            {renderStars(currentOrder.ratings.delivery ?? 0)}
          </View>
          {currentOrder.ratings.comment ? (
            <Text style={styles.ratingComment}>{currentOrder.ratings.comment}</Text>
          ) : null}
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
  status: {
    fontSize: 16,
    color: '#666',
  },
  address: {
    fontSize: 16,
    color: '#333',
    marginBottom: 10,
  },
  phone: {
    fontSize: 16,
    color: '#666',
  },
  orderItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  itemName: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  itemQuantity: {
    fontSize: 16,
    color: '#666',
  },
  actionButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 10,
    padding: 18,
    alignItems: 'center',
    margin: 15,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  trackButton: {
    backgroundColor: '#14A800',
    borderRadius: 10,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 15,
    marginBottom: 10,
  },
  trackButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  ratingCard: {
    backgroundColor: '#FFF9E6',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  ratingValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  ratingCommentContainer: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  ratingCommentLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  ratingComment: {
    fontSize: 14,
    color: '#0F172A',
    fontStyle: 'italic',
    lineHeight: 20,
  },
  ratingDate: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
  },
  ratingLabel: {
    fontWeight: '600',
    color: '#475569',
  },
  starRow: {
    flexDirection: 'row',
    gap: 4,
  },
  pickupButton: {
    backgroundColor: '#0EA5E9',
    borderRadius: 10,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 15,
  },
  pickupButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
  },
});

export default DeliveryOrderDetailScreen;

