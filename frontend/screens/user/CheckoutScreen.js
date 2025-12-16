import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { createOrder } from '../../redux/slices/orderSlice';
import { clearCart, selectCartTotal } from '../../redux/slices/cartSlice';
import { persistSelectedAddress } from '../../redux/slices/locationSlice';
// Note: Stripe integration requires proper setup
// For now, we'll use a simplified payment flow
// import { useStripe } from '@stripe/stripe-react-native';
import { Ionicons } from '@expo/vector-icons';
import AdaptiveKeyboardView from '../../components/AdaptiveKeyboardView';
import api from '../../config/api';

const PAYMENT_OPTIONS = [
  {
    id: 'upi',
    title: 'Pay with UPI',
    description: 'Google Pay, PhonePe, Paytm and more',
    icon: 'logo-google',
  },
  {
    id: 'card',
    title: 'Credit / Debit Card',
    description: 'Visa, Mastercard, Rupay, Maestro',
    icon: 'card-outline',
  },
  {
    id: 'cod',
    title: 'Cash on Delivery',
    description: 'Pay when the order arrives',
    icon: 'cash-outline',
  },
];

const CheckoutScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  // const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { items, vendorId } = useSelector((state) => state.cart);
  const { user, initialized } = useSelector((state) => state.auth);
  const { selectedAddress } = useSelector((state) => state.location);
  const { loading } = useSelector((state) => state.orders);
  const total = useSelector(selectCartTotal);

  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  const [deliveryPhone, setDeliveryPhone] = useState(user?.phone || '');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [upiId, setUpiId] = useState('');
  const [cardName, setCardName] = useState(user?.name || '');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [addressDetails, setAddressDetails] = useState('');
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(false);

  // Load saved addresses
  const loadSavedAddresses = useCallback(async () => {
    try {
      setLoadingAddresses(true);
      const response = await api.get('/address/get-addresses');
      setSavedAddresses(response.data?.data || []);
    } catch (error) {
      console.warn('Failed to load saved addresses', error);
      setSavedAddresses([]);
    } finally {
      setLoadingAddresses(false);
    }
  }, []);

  // Initialize from route params or Redux state
  useEffect(() => {
    if (route?.params?.selectedLocation) {
      const nextLocation = route.params.selectedLocation;
      setSelectedLocation(nextLocation);
      setDeliveryAddress(nextLocation.fullAddress || nextLocation.displayName || '');
      // Persist to Redux for app reload
      dispatch(persistSelectedAddress(nextLocation));
      navigation.setParams({ selectedLocation: undefined });
    } else if (selectedAddress && !selectedLocation) {
      // Load from Redux if available (app reload case)
      setSelectedLocation(selectedAddress);
      setDeliveryAddress(selectedAddress.fullAddress || selectedAddress.displayName || '');
    }
    loadSavedAddresses();
  }, [navigation, route?.params?.selectedLocation, selectedAddress, dispatch, loadSavedAddresses]);

  // Update delivery address when user data loads
  useEffect(() => {
    if (initialized && user && !selectedLocation) {
      setDeliveryPhone(user.phone || '');
      setCardName(user.name || '');
    }
  }, [initialized, user, selectedLocation]);

  const openLocationPicker = () => {
    navigation.navigate('LocationSelection', {
      selectionMode: 'picker',
      returnTo: 'Checkout',
    });
  };

  const handleSelectSavedAddress = (address) => {
    const locationData = {
      fullAddress: address.fullAddress,
      displayName: address.label || address.fullAddress,
      area: address.area,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      country: address.country,
      latitude: address.latitude,
      longitude: address.longitude,
      landmark: address.landmark,
    };
    setSelectedLocation(locationData);
    setDeliveryAddress(address.fullAddress);
    dispatch(persistSelectedAddress(locationData));
    setShowAddressModal(false);
  };

  const handleCheckout = async () => {
    if (!selectedLocation) {
      Alert.alert('Error', 'Please select a delivery location');
      return;
    }

    if (!deliveryPhone) {
      Alert.alert('Error', 'Please fill in delivery phone number');
      return;
    }

    try {
      if (paymentMethod === 'upi' && !upiId.trim()) {
        Alert.alert('Payment', 'Please enter your UPI ID.');
        return;
      }

      if (paymentMethod === 'card') {
        if (!cardName.trim() || !cardNumber.trim() || cardNumber.replace(/\s+/g, '').length < 12) {
          Alert.alert('Payment', 'Please enter a valid card holder name and card number.');
          return;
        }
        if (!cardExpiry.trim()) {
          Alert.alert('Payment', 'Please enter card expiry (MM/YY).');
          return;
        }
        if (!cardCvv.trim() || cardCvv.trim().length < 3) {
          Alert.alert('Payment', 'Please enter valid CVV.');
          return;
        }
      }

      const paymentDetails = {};
      if (paymentMethod === 'upi') {
        paymentDetails.upiId = upiId.trim();
      } else if (paymentMethod === 'card') {
        paymentDetails.cardHolder = cardName.trim();
        paymentDetails.cardNumber = cardNumber.replace(/\s+/g, '');
        paymentDetails.cardExpiry = cardExpiry.trim();
      }

      const locationPayload = {
        fullAddress: selectedLocation.fullAddress || selectedLocation.displayName,
        area: selectedLocation.area,
        city: selectedLocation.city,
        state: selectedLocation.state,
        pincode: selectedLocation.pincode,
        country: selectedLocation.country,
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        landmark: selectedLocation.landmark,
      };

      const baseAddress = deliveryAddress || locationPayload.fullAddress;
      const finalAddress = addressDetails ? `${baseAddress}, ${addressDetails}` : baseAddress;

      const orderData = {
        items: items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
        })),
        vendorId,
        deliveryAddress: finalAddress,
        deliveryPhone,
        specialInstructions,
        paymentMethod,
        paymentDetails,
        deliveryLocation: locationPayload,
      };

      const result = await dispatch(createOrder(orderData)).unwrap();

      // Clear cart
      dispatch(clearCart());

      Alert.alert('Order placed', 'Your order has been placed successfully!', [
        {
          text: 'Track Order',
          onPress: () => navigation.navigate('OrderTracking', { orderId: result.data._id }),
        },
        {
          text: 'View Orders',
          onPress: () => navigation.navigate('Orders'),
        },
      ]);
    } catch (error) {
      Alert.alert('Error', error || 'Failed to place order');
    }
  };

  const renderPaymentFields = () => {
    if (paymentMethod === 'upi') {
      return (
        <TextInput
          style={styles.input}
          placeholder="Enter UPI ID (e.g., name@bank)"
          value={upiId}
          onChangeText={setUpiId}
          autoCapitalize="none"
        />
      );
    }

    if (paymentMethod === 'card') {
      return (
        <>
          <TextInput
            style={styles.input}
            placeholder="Card Holder Name"
            value={cardName}
            onChangeText={setCardName}
          />
          <TextInput
            style={styles.input}
            placeholder="Card Number"
            value={cardNumber}
            onChangeText={setCardNumber}
            keyboardType="number-pad"
          />
          <View style={styles.cardRow}>
            <TextInput
              style={[styles.input, styles.cardHalf]}
              placeholder="MM/YY"
              value={cardExpiry}
              onChangeText={setCardExpiry}
              keyboardType="numbers-and-punctuation"
            />
            <TextInput
              style={[styles.input, styles.cardHalf]}
              placeholder="CVV"
              value={cardCvv}
              onChangeText={setCardCvv}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
            />
          </View>
        </>
      );
    }

    return (
      <View style={styles.codInfo}>
        <Ionicons name="shield-checkmark-outline" size={20} color="#14A800" />
        <Text style={styles.codInfoText}>Pay the total to the delivery partner upon arrival.</Text>
      </View>
    );
  };

  return (
    <AdaptiveKeyboardView
      style={styles.container}
      contentContainerStyle={styles.keyboardContent}
      keyboardVerticalOffset={80}
    >
      <View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Delivery Details</Text>
          <TouchableOpacity style={styles.locationSelector} onPress={openLocationPicker}>
            <View style={styles.locationIconWrapper}>
              <Ionicons name="location-outline" size={20} color="#14A800" />
            </View>
            <View style={styles.locationTextWrapper}>
              <Text style={styles.locationLabel}>
                {selectedLocation ? 'Deliver to' : 'Choose delivery location'}
              </Text>
              <Text style={styles.locationValue} numberOfLines={2}>
                {selectedLocation
                  ? selectedLocation.fullAddress || selectedLocation.displayName
                  : 'Tap to search apartments, areas or landmarks'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
          </TouchableOpacity>
          {savedAddresses.length > 0 && (
            <TouchableOpacity
              style={styles.savedAddressButton}
              onPress={() => setShowAddressModal(true)}
            >
              <Ionicons name="bookmark-outline" size={18} color="#14A800" />
              <Text style={styles.savedAddressButtonText}>
                Select from saved addresses ({savedAddresses.length})
              </Text>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        <TextInput
          style={styles.input}
            placeholder="Saved address label or custom address"
          value={deliveryAddress}
          onChangeText={setDeliveryAddress}
          multiline
        />
          <TextInput
            style={styles.input}
            placeholder="Apartment / Floor / Landmark (optional)"
            value={addressDetails}
            onChangeText={setAddressDetails}
          />
        <TextInput
          style={styles.input}
          placeholder="Phone Number *"
          value={deliveryPhone}
          onChangeText={setDeliveryPhone}
          keyboardType="phone-pad"
        />
        <TextInput
          style={styles.input}
          placeholder="Special Instructions (optional)"
          value={specialInstructions}
          onChangeText={setSpecialInstructions}
          multiline
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order Summary</Text>
        {items.map((item) => (
          <View key={item.menuItemId} style={styles.orderItem}>
              <Text style={styles.orderItemName}>
                {item.name} x {item.quantity}
              </Text>
            <Text style={styles.orderItemPrice}>
              ${(item.price * item.quantity).toFixed(2)}
            </Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalAmount}>${total.toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Payment Options</Text>
        {PAYMENT_OPTIONS.map((option) => {
          const selected = paymentMethod === option.id;
          return (
            <TouchableOpacity
              key={option.id}
              style={[styles.paymentOption, selected && styles.paymentOptionSelected]}
              onPress={() => setPaymentMethod(option.id)}
            >
              <View style={styles.paymentOptionIcon}>
                <Ionicons
                  name={option.icon}
                  size={20}
                  color={selected ? '#14A800' : '#64748B'}
                />
              </View>
              <View style={styles.paymentOptionContent}>
                  <Text
                    style={[
                      styles.paymentOptionTitle,
                      selected && styles.paymentOptionTitleSelected,
                    ]}
                  >
                  {option.title}
                </Text>
                <Text style={styles.paymentOptionDescription}>{option.description}</Text>
              </View>
              <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>
          );
        })}
        {renderPaymentFields()}
        </View>
      </View>

      <TouchableOpacity
        style={[styles.checkoutButton, loading && styles.buttonDisabled]}
        onPress={handleCheckout}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.checkoutButtonText}>Place Order & Pay</Text>
        )}
      </TouchableOpacity>

      {/* Saved Addresses Modal */}
      <Modal
        visible={showAddressModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddressModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Saved Address</Text>
              <TouchableOpacity onPress={() => setShowAddressModal(false)}>
                <Ionicons name="close" size={24} color="#0F172A" />
              </TouchableOpacity>
            </View>
            {loadingAddresses ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="large" color="#14A800" />
              </View>
            ) : savedAddresses.length === 0 ? (
              <View style={styles.modalEmpty}>
                <Ionicons name="bookmark-outline" size={48} color="#94A3B8" />
                <Text style={styles.modalEmptyText}>No saved addresses</Text>
                <Text style={styles.modalEmptySubtext}>
                  Save addresses from your profile to use them here
                </Text>
              </View>
            ) : (
              <FlatList
                data={savedAddresses}
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.addressOption}
                    onPress={() => handleSelectSavedAddress(item)}
                  >
                    <View style={styles.addressOptionIcon}>
                      <Ionicons name="home" size={20} color="#14A800" />
                    </View>
                    <View style={styles.addressOptionContent}>
                      <Text style={styles.addressOptionLabel}>{item.label || 'Saved Address'}</Text>
                      <Text style={styles.addressOptionAddress} numberOfLines={2}>
                        {item.fullAddress}
                      </Text>
                      {item.isDefault && (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Default</Text>
                        </View>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </AdaptiveKeyboardView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  keyboardContent: {
    paddingBottom: 40,
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    fontSize: 16,
    minHeight: 50,
  },
  locationSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    backgroundColor: '#fff',
  },
  locationIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0FFF4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  locationTextWrapper: {
    flex: 1,
  },
  locationLabel: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 2,
  },
  locationValue: {
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '600',
  },
  orderItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  orderItemName: {
    fontSize: 16,
    color: '#666',
  },
  orderItemPrice: {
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
  checkoutButton: {
    backgroundColor: '#14A800',
    borderRadius: 10,
    padding: 18,
    alignItems: 'center',
    margin: 20,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  checkoutButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#fff',
  },
  paymentOptionSelected: {
    borderColor: '#14A800',
    backgroundColor: '#F0FFF4',
  },
  paymentOptionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  paymentOptionContent: {
    flex: 1,
  },
  paymentOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  paymentOptionTitleSelected: {
    color: '#14A800',
  },
  paymentOptionDescription: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#cbd5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: '#14A800',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#14A800',
  },
  cardRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cardHalf: {
    flex: 1,
  },
  codInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FFF4',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    gap: 10,
  },
  codInfoText: {
    color: '#0F172A',
    flex: 1,
  },
  savedAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    backgroundColor: '#F8FAFC',
    gap: 10,
  },
  savedAddressButtonText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalLoading: {
    padding: 40,
    alignItems: 'center',
  },
  modalEmpty: {
    padding: 40,
    alignItems: 'center',
  },
  modalEmptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 16,
  },
  modalEmptySubtext: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 8,
    textAlign: 'center',
  },
  addressOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  addressOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0FFF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addressOptionContent: {
    flex: 1,
  },
  addressOptionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 4,
  },
  addressOptionAddress: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
  },
  defaultBadge: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: '#F0FFF4',
  },
  defaultBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#14A800',
  },
});

export default CheckoutScreen;

