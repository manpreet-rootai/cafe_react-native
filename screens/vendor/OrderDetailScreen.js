import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, TouchableWithoutFeedback, Keyboard, Platform } from 'react-native';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrder, updateOrderStatus } from '../../redux/slices/orderSlice';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import { CustomModal, ActionButton } from '../../components/Modal';

const OrderDetailScreen = ({ route, navigation }) => {
  const { orderId } = route.params;
  const dispatch = useDispatch();
  const { currentOrder, loading } = useSelector((state) => state.orders);
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [cancelResponseModalVisible, setCancelResponseModalVisible] = useState(false);
  const [cancelAction, setCancelAction] = useState(null); // 'accept' or 'reject'
  const [rejectReason, setRejectReason] = useState('');
  const [submittingResponse, setSubmittingResponse] = useState(false);

  useEffect(() => {
    dispatch(fetchOrder(orderId));
    loadDeliveryPartners();
  }, [orderId]);

  const loadDeliveryPartners = async () => {
    try {
      const response = await api.get('/vendor/delivery-partners', {
        params: { onlyAvailable: true },
      });
      setDeliveryPartners(response.data.data || []);
    } catch (error) {
      console.error('Error loading delivery partners:', error);
    }
  };

  const handleStatusUpdate = async (status) => {
    try {
      await dispatch(updateOrderStatus({ orderId, status })).unwrap();
      Alert.alert('Success', 'Order status updated');
    } catch (error) {
      Alert.alert('Error', error || 'Failed to update status');
    }
  };

  const handleAssignDelivery = async (deliveryPartnerId) => {
    try {
      await api.patch(`/orders/${orderId}/assign-delivery`, { deliveryPartnerId });
      Alert.alert('Success', 'Delivery partner assigned');
      dispatch(fetchOrder(orderId));
    } catch (error) {
      Alert.alert('Error', 'Failed to assign delivery partner');
    }
  };

  if (loading || !currentOrder) {
    return (
      <View style={styles.centerContainer}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const handleAcceptOrder = async () => {
    try {
      await api.patch(`/vendor/orders/${orderId}/status`, { status: 'accepted' });
      Alert.alert('Success', 'Order accepted');
      dispatch(fetchOrder(orderId));
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to accept order');
    }
  };

  const handleRejectOrder = async () => {
    Alert.alert(
      'Reject Order',
      'Are you sure you want to reject this order?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.patch(`/vendor/orders/${orderId}/status`, { status: 'cancelled' });
              Alert.alert('Success', 'Order rejected');
              dispatch(fetchOrder(orderId));
            } catch (error) {
              Alert.alert('Error', error.response?.data?.message || 'Failed to reject order');
            }
          },
        },
      ]
    );
  };

  const handleCancelResponseClick = (action) => {
    setCancelAction(action);
    setRejectReason('');
    setCancelResponseModalVisible(true);
  };

  const handleSubmitCancelResponse = async () => {
  Keyboard.dismiss();

  if (cancelAction === 'reject' && !rejectReason.trim()) {
    Alert.alert('Error', 'Please provide a reason for rejecting the cancellation request');
    return;
  }

  setSubmittingResponse(true);
  try {
    await api.patch(`/vendor/orders/${orderId}/cancel-response`, {
      action: cancelAction,
      reason: cancelAction === 'reject' ? rejectReason.trim() : '',
    });

    Alert.alert('Success', `Cancellation request ${cancelAction}ed`);
    setCancelResponseModalVisible(false);
    setCancelAction(null);
    setRejectReason('');
    dispatch(fetchOrder(orderId));
  } catch (error) {
    Alert.alert(
      'Error',
      error.response?.data?.message || 'Failed to respond to cancellation request'
    );
  } finally {
    setSubmittingResponse(false);
  }
};


  const getNextStatus = () => {
    switch (currentOrder.status) {
      case 'pending':
        return null; // Show accept/reject instead
      case 'accepted':
        return 'preparing';
      case 'preparing':
        return 'ready';
      default:
        return null;
    }
  };

  const nextStatus = getNextStatus();

  return (
    <>
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order #{currentOrder._id.slice(-6)}</Text>
        <Text style={styles.status}>Status: {currentOrder.status.replace('_', ' ')}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Items</Text>
        {currentOrder.items.map((item, index) => (
          <View key={index} style={styles.orderItem}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.itemQuantity}>x{item.quantity}</Text>
            <Text style={styles.itemPrice}>${(item.price * item.quantity).toFixed(2)}</Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalAmount}>${currentOrder.totalPrice.toFixed(2)}</Text>
        </View>
      </View>

      {currentOrder.ratings?.food && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer Rating</Text>
          <View style={styles.ratingCard}>
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={24} color="#FFB800" />
              <Text style={styles.ratingValue}>
                Food: {currentOrder.ratings.food.toFixed(1)}/5.0
              </Text>
            </View>
            {currentOrder.ratings.delivery && (
              <View style={styles.ratingRow}>
                <Ionicons name="bicycle" size={20} color="#14A800" />
                <Text style={styles.ratingValue}>
                  Delivery: {currentOrder.ratings.delivery.toFixed(1)}/5.0
                </Text>
              </View>
            )}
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

      {currentOrder.status === 'pending' && (
        <View style={styles.orderActions}>
          <TouchableOpacity
            style={styles.acceptButton}
            onPress={handleAcceptOrder}
          >
            <Ionicons name="checkmark-circle" size={24} color="#fff" />
            <Text style={styles.acceptButtonText}>Accept Order</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.rejectButton}
            onPress={handleRejectOrder}
          >
            <Ionicons name="close-circle" size={24} color="#fff" />
            <Text style={styles.rejectButtonText}>Reject Order</Text>
          </TouchableOpacity>
        </View>
      )}

      {nextStatus && (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleStatusUpdate(nextStatus)}
        >
          <Text style={styles.actionButtonText}>
            Mark as {nextStatus.replace('_', ' ').toUpperCase()}
          </Text>
        </TouchableOpacity>
      )}

      {currentOrder.deliveryPartnerId && (
        <TouchableOpacity
          style={styles.trackButton}
          onPress={() => navigation.navigate('LiveTracking', { orderId })}
        >
          <Text style={styles.trackButtonText}>Track live locations</Text>
        </TouchableOpacity>
      )}

      {currentOrder.status === 'ready' && !currentOrder.deliveryPartnerId && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Assign Delivery Partner</Text>
          <TouchableOpacity
            style={styles.nearbyButton}
            onPress={() => navigation.navigate('NearbyDeliveryPartners', { orderId })}
          >
            <Ionicons name="location" size={20} color="#14A800" />
            <Text style={styles.nearbyButtonText}>Find Nearby Delivery Partners</Text>
          </TouchableOpacity>
          {deliveryPartners.length > 0 && (
            <>
              <Text style={styles.sectionSubtitle}>Available Partners</Text>
              {deliveryPartners.map((partner) => (
                <TouchableOpacity
                  key={partner._id}
                  style={styles.deliveryPartner}
                  onPress={() => handleAssignDelivery(partner._id)}
                >
                  <Text style={styles.partnerName}>{partner.name}</Text>
                </TouchableOpacity>
              ))}
            </>
          )}
        </View>
      )}

      {/* Cancellation Request Section */}
      {currentOrder.cancellationRequest?.requested && 
       currentOrder.cancellationResponse?.status === 'pending' && (
        <View style={styles.section}>
          <View style={styles.cancelRequestHeader}>
            <Ionicons name="alert-circle" size={24} color="#F97316" />
            <Text style={styles.cancelRequestTitle}>Cancellation Request</Text>
          </View>
          <View style={styles.cancelRequestCard}>
            <Text style={styles.cancelRequestLabel}>Customer Reason:</Text>
            <Text style={styles.cancelRequestReason}>
              {currentOrder.cancellationRequest.reason}
            </Text>
            <Text style={styles.cancelRequestDate}>
              Requested: {new Date(currentOrder.cancellationRequest.requestedAt).toLocaleString()}
            </Text>
          </View>
          <View style={styles.cancelResponseActions}>
            <TouchableOpacity
              style={styles.acceptCancelButton}
              onPress={() => handleCancelResponseClick('accept')}
            >
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.acceptCancelButtonText}>Accept</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.rejectCancelButton}
              onPress={() => handleCancelResponseClick('reject')}
            >
              <Ionicons name="close-circle" size={20} color="#fff" />
              <Text style={styles.rejectCancelButtonText}>Reject</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Show cancellation response if already responded */}
      {currentOrder.cancellationRequest?.requested && 
       currentOrder.cancellationResponse?.status !== 'pending' && (
        <View style={styles.section}>
          <View style={styles.cancelResponseHeader}>
            <Ionicons 
              name={currentOrder.cancellationResponse.status === 'accepted' ? 'checkmark-circle' : 'close-circle'} 
              size={24} 
              color={currentOrder.cancellationResponse.status === 'accepted' ? '#22C55E' : '#EF4444'} 
            />
            <Text style={styles.cancelResponseTitle}>
              Cancellation {currentOrder.cancellationResponse.status === 'accepted' ? 'Accepted' : 'Rejected'}
            </Text>
          </View>
          {currentOrder.cancellationResponse.reason && (
            <View style={styles.cancelResponseCard}>
              <Text style={styles.cancelResponseLabel}>Your Reason:</Text>
              <Text style={styles.cancelResponseReason}>
                {currentOrder.cancellationResponse.reason}
              </Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>

      {/* Cancel Response Modal */}
     {/* Cancel Response Modal */}
<CustomModal
  visible={cancelResponseModalVisible}
  onClose={() => {
    setCancelResponseModalVisible(false);
    setCancelAction(null);
    setRejectReason('');
    Keyboard.dismiss();
  }}
  title={
    cancelAction === 'accept'
      ? 'Accept Cancellation Request'
      : 'Reject Cancellation Request'
  }
>
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 20}
  >
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View>

        {cancelAction === 'accept' ? (
          <>
            <Text style={styles.modalText}>
              Are you sure you want to accept this cancellation request? The order will be cancelled and refunded if payment was made.
            </Text>

            <View style={styles.modalActions}>
              <ActionButton
                label="Cancel"
                variant="secondary"
                onPress={() => {
                  setCancelResponseModalVisible(false);
                  setCancelAction(null);
                  Keyboard.dismiss();
                }}
                style={styles.modalButton}
              />

              <ActionButton
                label="Accept"
                icon="checkmark-circle"
                onPress={handleSubmitCancelResponse}
                style={styles.modalButton}
                disabled={submittingResponse}
              />
            </View>
          </>
        ) : (
          <>
            <Text style={styles.modalText}>
              Please provide a reason for rejecting the cancellation request:
            </Text>

            <TextInput
              style={[styles.rejectReasonInput, {
                minHeight: 140,
                textAlignVertical: 'top',
              }]}
              placeholder="Enter rejection reason..."
              placeholderTextColor="#94A3B8"
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              returnKeyType="done"
              blurOnSubmit
              onSubmitEditing={Keyboard.dismiss}
            />

            <View style={styles.modalActions}>
              <ActionButton
                label="Cancel"
                variant="secondary"
                onPress={() => {
                  setCancelResponseModalVisible(false);
                  setCancelAction(null);
                  setRejectReason('');
                  Keyboard.dismiss();
                }}
                style={styles.modalButton}
              />

              <ActionButton
                label={submittingResponse ? "Rejecting..." : "Reject Request"}
                variant="danger"
                icon="close-circle"
                onPress={handleSubmitCancelResponse}
                style={styles.modalButton}
                disabled={submittingResponse || !rejectReason.trim()}
              />
            </View>
          </>
        )}

      </View>
    </TouchableWithoutFeedback>
  </KeyboardAvoidingView>
</CustomModal>

    </>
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
    marginRight: 10,
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 2,
    borderTopColor: '#f0f0f0',
  },
  totalLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  totalAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#14A800',
  },
  actionButton: {
    backgroundColor: '#14A800',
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
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 18,
    alignItems: 'center',
    marginHorizontal: 15,
    marginBottom: 10,
  },
  trackButtonText: {
    color: '#14A800',
    fontSize: 16,
    fontWeight: '700',
  },
  deliveryPartner: {
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
  },
  partnerName: {
    fontSize: 16,
    color: '#333',
  },
  orderActions: {
    flexDirection: 'row',
    gap: 12,
    marginHorizontal: 15,
    marginTop: 15,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: '#22C55E',
    borderRadius: 10,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  rejectButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rejectButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  nearbyButton: {
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  nearbyButtonText: {
    color: '#14A800',
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#475569',
    marginTop: 8,
    marginBottom: 12,
  },
  cancelRequestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  cancelRequestTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F97316',
  },
  cancelRequestCard: {
    backgroundColor: '#FFF7ED',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  cancelRequestLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9A3412',
    marginBottom: 8,
  },
  cancelRequestReason: {
    fontSize: 15,
    color: '#7C2D12',
    marginBottom: 8,
    lineHeight: 22,
  },
  cancelRequestDate: {
    fontSize: 12,
    color: '#9A3412',
  },
  cancelResponseActions: {
    flexDirection: 'row',
    gap: 12,
  },
  acceptCancelButton: {
    flex: 1,
    backgroundColor: '#22C55E',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  acceptCancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  rejectCancelButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rejectCancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelResponseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  cancelResponseTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  cancelResponseCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelResponseLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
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
  cancelResponseReason: {
    fontSize: 15,
    color: '#0F172A',
    lineHeight: 22,
  },
  modalText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 20,
    lineHeight: 24,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  modalButton: {
    flex: 1,
  },
  rejectReasonInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#F8FAFC',
    minHeight: 100,
    marginBottom: 20,
  },
});

export default OrderDetailScreen;

