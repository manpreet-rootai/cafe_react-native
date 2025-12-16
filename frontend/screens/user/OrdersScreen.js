import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, TouchableWithoutFeedback, Keyboard, Platform } from 'react-native';


import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrders, submitOrderRating } from '../../redux/slices/orderSlice';
import { Ionicons } from '@expo/vector-icons';
import { CustomModal, ActionButton } from '../../components/Modal';
import SafeImage from '../../components/SafeImage';
import api from '../../config/api';
import { setCartFromOrder } from '../../redux/slices/cartSlice';

const getStatusColor = (status) => {
  switch (status) {
    case 'pending':
      return '#FFA500';
    case 'accepted':
    case 'preparing':
      return '#2196F3';
    case 'ready':
      return '#4CAF50';
    case 'out_for_delivery':
      return '#9C27B0';
    case 'delivered':
      return '#4CAF50';
    case 'cancelled':
      return '#f44336';
    default:
      return '#666';
  }
};

const OrdersScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { orders, loading } = useSelector((state) => state.orders);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [search, setSearch] = useState('');
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [ratingOrder, setRatingOrder] = useState(null);
  const [foodRatingValue, setFoodRatingValue] = useState(0);
  const [deliveryRatingValue, setDeliveryRatingValue] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const openRatingModal = (order) => {
    setRatingOrder(order);
    setFoodRatingValue(order.ratings?.food || 0);
    setDeliveryRatingValue(order.ratings?.delivery || 0);
    setRatingComment(order.ratings?.comment || '');
    setRatingModalVisible(true);
  };

  const handleSubmitRating = async () => {
    if (!ratingOrder) return;
    if (!foodRatingValue && !deliveryRatingValue) {
      Alert.alert('Rate order', 'Please rate the food or the delivery.');
      return;
    }
    try {
      setSubmittingRating(true);
      await dispatch(
        submitOrderRating({
          orderId: ratingOrder._id,
          foodRating: foodRatingValue,
          deliveryRating: deliveryRatingValue,
          comment: ratingComment,
        })
      ).unwrap();
      Alert.alert('Thank you!', 'Your ratings have been submitted.');
      setRatingModalVisible(false);
      setRatingOrder(null);
      setRatingComment('');
      loadOrders();
    } catch (error) {
      Alert.alert('Error', error || 'Unable to submit rating');
    } finally {
      setSubmittingRating(false);
    }
  };

  const RatingSelector = ({ value, onSelect }) => (
    <View style={styles.ratingSelectorRow}>
      {[1, 2, 3, 4, 5].map((score) => (
        <TouchableOpacity key={score} onPress={() => onSelect(score)}>
          <Ionicons
            name={value >= score ? 'star' : 'star-outline'}
            size={26}
            color="#FFB703"
          />
        </TouchableOpacity>
      ))}
    </View>
  );


  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = () => {
    dispatch(fetchOrders());
  };

  const handleViewDetails = (order) => {
    setSelectedOrder(order);
    setViewModalVisible(true);
  };

  const handleCancelRequest = (order) => {
    if (order.status === 'delivered' || order.status === 'cancelled') {
      Alert.alert('Error', 'Cannot cancel a delivered or already cancelled order');
      return;
    }
    if (order.cancellationRequest?.requested) {
      Alert.alert('Info', 'Cancellation request already submitted');
      return;
    }
    setSelectedOrder(order);
    setCancelReason('');
    setCancelModalVisible(true);
  };

  const handleSubmitCancelRequest = async () => {
  Keyboard.dismiss();

  if (!cancelReason.trim()) {
    Alert.alert('Error', 'Please provide a reason for cancellation');
    return;
  }

  setSubmittingCancel(true);
  try {
    await api.post(`/orders/${selectedOrder._id}/cancel-request`, {
      reason: cancelReason.trim(),
    });

    Alert.alert('Success', 'Cancellation request submitted');
    setCancelModalVisible(false);
    setSelectedOrder(null);
    setCancelReason('');
    loadOrders();
  } catch (error) {
    Alert.alert('Error', error.response?.data?.message || 'Failed to submit cancellation request');
  } finally {
    setSubmittingCancel(false);
  }
};


  const canCancelOrder = (order) => {
    return (
      order.status !== 'delivered' &&
      order.status !== 'cancelled' &&
      !order.cancellationRequest?.requested
    );
  };

  const formatAmount = (amount = 0) => `₹${Number(amount).toFixed(0)}`;

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .filter((order) => {
        if (!query) return true;
        const vendorName = order.vendorId?.vendorInfo?.cafeName || order.vendorId?.name || '';
        const itemsText = (order.items || []).map((i) => i.name).join(' ');
        return `${vendorName} ${itemsText}`.toLowerCase().includes(query);
      });
  }, [orders, search]);

  const handleReorder = (order) => {
    if (!order.items || order.items.length === 0) {
      Alert.alert('Unavailable', 'This order has no items to reorder.');
      return;
    }
    const vendorId = order.vendorId?._id || order.vendorId;
    dispatch(
      setCartFromOrder({
        vendorId,
        items: order.items,
      })
    );
    Alert.alert('Added to cart', 'Items from this order are ready in your cart.');
    navigation.navigate('Home', { screen: 'Cart' });
  };

  const renderStars = (value = 0, size = 16) => {
    const stars = [];
    for (let i = 1; i <= 5; i += 1) {
      const icon =
        value >= i ? 'star' : value >= i - 0.5 ? 'star-half' : 'star-outline';
      stars.push(<Ionicons key={i} name={icon} size={size} color="#FFB703" />);
    }
    return <View style={styles.starsRow}>{stars}</View>;
  };

  const renderOrder = ({ item }) => {
    const vendor = item.vendorId || {};
    const restaurantName = vendor.vendorInfo?.cafeName || vendor.name || 'Restaurant';
    const restaurantLocation = vendor.vendorInfo?.location || 'Nearby';
    const statusColor = getStatusColor(item.status);
    const total = formatAmount(item.totalPrice || 0);
    const isDelivered = item.status === 'delivered';
    const hasRatings = Boolean(item.ratings?.ratedAt);
    const showTrackButton = !isDelivered;
    const showRateButton = isDelivered && !hasRatings;

    return (
      <View style={styles.orderCard}>
        <View style={styles.cardHeader}>
          <View style={styles.vendorInfo}>
            <SafeImage
              source={vendor.vendorInfo?.restaurantImage}
              style={styles.vendorImage}
              placeholder={
                <View style={styles.vendorPlaceholder}>
                  <Ionicons name="fast-food-outline" size={24} color="#94A3B8" />
                </View>
              }
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.vendorName} numberOfLines={1}>
                {restaurantName}
              </Text>
              <Text style={styles.vendorLocation} numberOfLines={1}>
                {restaurantLocation}
              </Text>
            </View>
          </View>
          <View style={[styles.statusPill, { backgroundColor: statusColor }]}>
            <Text style={styles.statusPillText}>{item.status.replace('_', ' ')}</Text>
            {isDelivered && <Ionicons name="checkmark-circle" size={14} color="#fff" />}
          </View>
        </View>

        <View style={styles.itemsContainer}>
          {item.items?.slice(0, 2).map((food, idx) => (
            <View key={`${food.menuItemId}-${idx}`} style={styles.itemRow}>
              <Text style={styles.itemQuantity}>{food.quantity}x</Text>
              <Text style={styles.itemName} numberOfLines={1}>
                {food.name}
              </Text>
            </View>
          ))}
          {item.items?.length > 2 && (
            <Text style={styles.moreItems}>+{item.items.length - 2} more items</Text>
          )}
        </View>

        <View style={styles.ratingContainer}>
          <View style={styles.ratingBlock}>
            <Text style={styles.ratingLabel}>Food Rating</Text>
            {hasRatings ? renderStars(item.ratings?.food, 18) : <Text style={styles.ratingPlaceholder}>Rate order</Text>}
          </View>
          <View style={styles.ratingBlock}>
            <Text style={styles.ratingLabel}>Delivery Rating</Text>
            {hasRatings
              ? renderStars(item.ratings?.delivery, 18)
              : <Text style={styles.ratingPlaceholder}>Rate rider</Text>}
          </View>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>
            Ordered: {new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{' '}
            • {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          <Text style={styles.metaTotal}>{total}</Text>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.reorderButton}
            onPress={() => handleReorder(item)}
            activeOpacity={0.9}
          >
            <Text style={styles.reorderText}>Reorder</Text>
          </TouchableOpacity>
          <View style={styles.actionsRight}>
            {showTrackButton && (
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => navigation.navigate('OrderTracking', { orderId: item._id })}
              >
                <Ionicons name="navigate" size={16} color="#14A800" />
                <Text style={styles.iconButtonText}>Track</Text>
              </TouchableOpacity>
            )}
            {showRateButton && (
              <TouchableOpacity
                style={[styles.iconButton, styles.rateButton]}
                onPress={() => openRatingModal(item)}
              >
                <Ionicons name="star" size={16} color="#fff" />
                <Text style={styles.rateButtonText}>Rate</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.iconButton} onPress={() => handleViewDetails(item)}>
              <Ionicons name="receipt-outline" size={16} color="#14A800" />
              <Text style={styles.iconButtonText}>Details</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.pageHeader}>
        <View>
          <Text style={styles.pageTitle}>My Account</Text>
          <Text style={styles.pageSubtitle}>All your delicious journeys</Text>
        </View>
    <TouchableOpacity 
  style={styles.helpButton}
  onPress={() => navigation.navigate('HelpSupport')}
>
  <Text style={styles.helpText}>Help</Text>
</TouchableOpacity>

      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color="#94A3B8" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search past orders"
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color="#94A3B8" />
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={filteredOrders}
        renderItem={renderOrder}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadOrders} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="receipt-outline" size={80} color="#ccc" />
            <Text style={styles.emptyText}>No orders yet</Text>
          </View>
        }
      />

      {/* View Details Modal */}
      <CustomModal
        visible={viewModalVisible}
        onClose={() => {
          setViewModalVisible(false);
          setSelectedOrder(null);
        }}
        title="Order Details"
      >
        {selectedOrder && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalOrderHeader}>
              <Text style={styles.modalOrderId}>Order #{selectedOrder._id.slice(-6)}</Text>
              <View style={[styles.modalStatusBadge, { backgroundColor: getStatusColor(selectedOrder.status) }]}>
                <Text style={styles.modalStatusText}>
                  {selectedOrder.status.replace('_', ' ').toUpperCase()}
                </Text>
              </View>
            </View>

            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>Items</Text>
              {selectedOrder.items?.map((item, index) => (
                <View key={index} style={styles.modalItemRow}>
                  <Text style={styles.modalItemName}>{item.name}</Text>
                  <Text style={styles.modalItemQuantity}>x{item.quantity}</Text>
                  <Text style={styles.modalItemPrice}>${(item.price * item.quantity).toFixed(2)}</Text>
                </View>
              ))}
            </View>

            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>Order Information</Text>
              <View style={styles.modalInfoRow}>
                <Text style={styles.modalInfoLabel}>Total:</Text>
                <Text style={styles.modalInfoValue}>${selectedOrder.totalPrice.toFixed(2)}</Text>
              </View>
              <View style={styles.modalInfoRow}>
                <Text style={styles.modalInfoLabel}>Payment:</Text>
                <Text style={styles.modalInfoValue}>
                  {selectedOrder.paymentMethod?.toUpperCase()} - {selectedOrder.paymentStatus}
                </Text>
              </View>
              <View style={styles.modalInfoRow}>
                <Text style={styles.modalInfoLabel}>Date:</Text>
                <Text style={styles.modalInfoValue}>
                  {new Date(selectedOrder.createdAt).toLocaleString()}
                </Text>
              </View>
            </View>

            {selectedOrder.cancellationRequest?.requested && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Cancellation Request</Text>
                <Text style={styles.modalCancelReason}>
                  Reason: {selectedOrder.cancellationRequest.reason}
                </Text>
                {selectedOrder.cancellationResponse?.status && (
                  <View style={styles.modalCancelResponse}>
                    <Text style={styles.modalCancelStatus}>
                      Status: {selectedOrder.cancellationResponse.status.toUpperCase()}
                    </Text>
                    {selectedOrder.cancellationResponse.reason && (
                      <Text style={styles.modalCancelResponseReason}>
                        {selectedOrder.cancellationResponse.reason}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            )}

            <View style={styles.modalActions}>
              <ActionButton
                label="Track Order"
                icon="location-outline"
                onPress={() => {
                  setViewModalVisible(false);
                  navigation.navigate('OrderTracking', { orderId: selectedOrder._id });
                }}
                style={styles.modalButton}
              />
              {canCancelOrder(selectedOrder) && (
                <ActionButton
                  label="Cancel Order"
                  variant="danger"
                  icon="close-circle-outline"
                  onPress={() => {
                    setViewModalVisible(false);
                    handleCancelRequest(selectedOrder);
                  }}
                  style={styles.modalButton}
                />
              )}
            </View>
          </ScrollView>
        )}
      </CustomModal>

      {/* Cancel Order Modal */}
      <CustomModal
        visible={ratingModalVisible}
        onClose={() => {
          setRatingModalVisible(false);
          setRatingOrder(null);
        }}
        title="Rate your order"
      >
        {ratingOrder && (
          <View style={styles.ratingModalContent}>
            <Text style={styles.ratingModalTitle}>
              {ratingOrder.vendorId?.vendorInfo?.cafeName || ratingOrder.vendorId?.name}
            </Text>
            <Text style={styles.ratingModalLabel}>Food quality</Text>
            <RatingSelector value={foodRatingValue} onSelect={setFoodRatingValue} />
            <Text style={[styles.ratingModalLabel, { marginTop: 12 }]}>Delivery experience</Text>
            <RatingSelector value={deliveryRatingValue} onSelect={setDeliveryRatingValue} />
            <TextInput
              style={styles.ratingInput}
              placeholder="Share quick feedback (optional)"
              placeholderTextColor="#94A3B8"
              value={ratingComment}
              onChangeText={setRatingComment}
              multiline
            />
            <View style={styles.ratingActions}>
              <ActionButton
                label="Maybe later"
                variant="secondary"
                onPress={() => {
                  setRatingModalVisible(false);
                  setRatingOrder(null);
                }}
                style={styles.modalButton}
              />
              <ActionButton
                label="Submit"
                icon="star"
                onPress={handleSubmitRating}
                style={styles.modalButton}
                disabled={submittingRating}
              />
            </View>
          </View>
        )}
      </CustomModal>

     <CustomModal
  visible={cancelModalVisible}
  onClose={() => {
    setCancelModalVisible(false);
    setSelectedOrder(null);
    setCancelReason('');
    Keyboard.dismiss();
  }}
  title="Cancel Order"
>
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 20}
  >
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View>

        {selectedOrder && (
          <Text style={styles.modalText}>
            Please provide a reason for cancelling order #{selectedOrder._id.slice(-6)}
          </Text>
        )}

        <TextInput
          style={[styles.cancelReasonInput, {
            minHeight: 140,
            textAlignVertical: 'top',
          }]}
          placeholder="Enter cancellation reason..."
          placeholderTextColor="#94A3B8"
          value={cancelReason}
          onChangeText={setCancelReason}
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
              setCancelModalVisible(false);
              setSelectedOrder(null);
              setCancelReason('');
              Keyboard.dismiss();
            }}
            style={styles.modalButton}
          />

          <ActionButton
            label={submittingCancel ? "Submitting..." : "Submit Request"}
            icon="send-outline"
            onPress={handleSubmitCancelRequest}
            style={styles.modalButton}
            disabled={submittingCancel || !cancelReason.trim()}
          />
        </View>

      </View>
    </TouchableWithoutFeedback>
  </KeyboardAvoidingView>
</CustomModal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F8FF',
  },
  pageHeader: {
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 24,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
  },
  pageSubtitle: {
    color: '#94A3B8',
    marginTop: 4,
  },
  helpButton: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFE7D9',
  },
  helpText: {
    color: '#FF7A18',
    fontWeight: '600',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
  },
  listContent: {
    padding: 20,
    paddingBottom: 120,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 18,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  vendorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  vendorImage: {
    width: 54,
    height: 54,
    borderRadius: 16,
  },
  vendorPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vendorName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  vendorLocation: {
    color: '#94A3B8',
    fontSize: 13,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusPillText: {
    color: '#fff',
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  itemsContainer: {
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#F8FAFC',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  itemQuantity: {
    fontWeight: '700',
    color: '#0F172A',
  },
  itemName: {
    flex: 1,
    color: '#475569',
    fontWeight: '600',
  },
  moreItems: {
    fontSize: 12,
    color: '#94A3B8',
  },
  ratingContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 12,
  },
  ratingBlock: {
    flex: 1,
  },
  ratingLabel: {
    color: '#94A3B8',
    fontSize: 12,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  ratingPlaceholder: {
    color: '#CBD5F5',
    fontSize: 12,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  metaText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  metaTotal: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  reorderButton: {
    flex: 1,
    backgroundColor: '#FFEDE1',
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: 'center',
  },
  reorderText: {
    color: '#FF7A18',
    fontWeight: '700',
  },
  actionsRight: {
    flexDirection: 'row',
    gap: 10,
  },
  iconButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  iconButtonText: {
    color: '#14A800',
    fontWeight: '600',
  },
  rateButton: {
    backgroundColor: '#14A800',
    borderColor: '#14A800',
  },
  rateButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 20,
  },
  ratingModalContent: {
    paddingBottom: 10,
  },
  ratingModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  ratingModalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475467',
    marginBottom: 6,
  },
  ratingSelectorRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  ratingInput: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    color: '#0F172A',
  },
  ratingActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  modalOrderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalOrderId: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalStatusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  modalStatusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  modalSection: {
    marginBottom: 20,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  modalItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalItemName: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  modalItemQuantity: {
    fontSize: 14,
    color: '#666',
    marginHorizontal: 12,
  },
  modalItemPrice: {
    fontSize: 15,
    fontWeight: '600',
    color: '#14A800',
  },
  modalInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalInfoLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  modalInfoValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  modalCancelReason: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
  },
  modalCancelResponse: {
    marginTop: 8,
    padding: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
  },
  modalCancelStatus: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  modalCancelResponseReason: {
    fontSize: 13,
    color: '#666',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  modalButton: {
    flex: 1,
  },
  modalText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 16,
    lineHeight: 24,
  },
  cancelReasonInput: {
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

export default OrdersScreen;

