import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { removeFromCart, updateQuantity, selectCartTotal } from '../../redux/slices/cartSlice';
import { Ionicons } from '@expo/vector-icons';
import SafeImage from '../../components/SafeImage';

const CartScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { items } = useSelector((state) => state.cart);
  const total = useSelector(selectCartTotal);

  // ✅ Modal State
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState(null);

  const handleUpdateQuantity = (menuItemId, quantity) => {
    if (quantity <= 0) return;
    dispatch(updateQuantity({ menuItemId, quantity }));
  };

  const handleRemoveConfirm = (menuItemId) => {
    setSelectedItemId(menuItemId);
    setConfirmVisible(true);
  };

  const handleRemove = () => {
    dispatch(removeFromCart(selectedItemId));
    setConfirmVisible(false);
    setSelectedItemId(null);
  };

  const renderItem = ({ item }) => (
    <View style={styles.cartItem}>
      <SafeImage
        source={item.image || item.imageUrl}
        style={styles.itemImage}
        placeholder={<Ionicons name="fast-food-outline" size={30} color="#ccc" />}
      />

      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>

        <View style={styles.quantityControls}>
          <TouchableOpacity
            style={styles.quantityButton}
            onPress={() => handleUpdateQuantity(item.menuItemId, item.quantity - 1)}
          >
            <Ionicons name="remove" size={18} color="#14A800" />
          </TouchableOpacity>

          <Text style={styles.quantity}>{item.quantity}</Text>

          <TouchableOpacity
            style={styles.quantityButton}
            onPress={() => handleUpdateQuantity(item.menuItemId, item.quantity + 1)}
          >
            <Ionicons name="add" size={18} color="#14A800" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.itemActions}>
        <Text style={styles.itemTotal}>
          ${(item.price * item.quantity).toFixed(2)}
        </Text>

        {/* ✅ Confirm before delete */}
        <TouchableOpacity onPress={() => handleRemoveConfirm(item.menuItemId)}>
          <Ionicons name="trash-outline" size={20} color="#ff4444" />
        </TouchableOpacity>
      </View>
    </View>
  );

  // ✅ Empty Cart UI
  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="cart-outline" size={80} color="#ccc" />
        <Text style={styles.emptyText}>Your cart is empty</Text>
        <TouchableOpacity
          style={styles.shopButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.shopButtonText}>Start Shopping</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.menuItemId}
        contentContainerStyle={styles.listContent}
      />

      {/* ✅ Footer */}
      <View style={styles.footer}>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total:</Text>
          <Text style={styles.totalAmount}>${total.toFixed(2)}</Text>
        </View>

        <TouchableOpacity
          style={styles.checkoutButton}
          onPress={() => navigation.navigate('Checkout')}
        >
          <Text style={styles.checkoutButtonText}>Proceed to Checkout</Text>
        </TouchableOpacity>
      </View>

      {/* ✅ Remove Confirmation Modal */}
      {confirmVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Remove Item</Text>
            <Text style={styles.modalMessage}>
              Are you sure you want to remove this item from your cart?
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setConfirmVisible(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={handleRemove}
              >
                <Text style={styles.deleteText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

    </View>
  );
};

export default CartScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },

  listContent: {
    padding: 15,
  },

  cartItem: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  itemImage: {
    width: 80,
    height: 80,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
  },

  itemInfo: {
    flex: 1,
    marginLeft: 15,
    justifyContent: 'space-between',
  },

  itemName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },

  itemPrice: {
    fontSize: 14,
    color: '#666',
  },

  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  quantityButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
  },

  quantity: {
    marginHorizontal: 15,
    fontSize: 16,
    fontWeight: '600',
  },

  itemActions: {
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },

  itemTotal: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#14A800',
  },

  footer: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    padding: 20,
    backgroundColor: '#fff',
  },

  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },

  totalLabel: {
    fontSize: 20,
    fontWeight: '600',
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
  },

  checkoutButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },

  emptyText: {
    fontSize: 18,
    color: '#666',
    marginTop: 20,
    marginBottom: 30,
  },

  shopButton: {
    backgroundColor: '#14A800',
    borderRadius: 10,
    padding: 15,
    paddingHorizontal: 30,
  },

  shopButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  /* ✅ Modal Styles */
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  modalBox: {
    backgroundColor: '#fff',
    padding: 25,
    borderRadius: 15,
    width: '80%',
    alignItems: 'center',
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },

  modalMessage: {
    fontSize: 15,
    textAlign: 'center',
    color: '#555',
    marginBottom: 20,
  },

  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },

  cancelButton: {
    backgroundColor: '#f1f1f1',
    padding: 12,
    borderRadius: 8,
    flex: 1,
    marginRight: 10,
    alignItems: 'center',
  },

  deleteButton: {
    backgroundColor: '#ff4444',
    padding: 12,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },

  cancelText: {
    color: '#333',
    fontWeight: '600',
  },

  deleteText: {
    color: '#fff',
    fontWeight: '600',
  },
});
