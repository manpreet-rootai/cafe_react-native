import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMenuItem } from '../../redux/slices/menuSlice';
import { addToCart } from '../../redux/slices/cartSlice';
import { Ionicons } from '@expo/vector-icons';
import SafeImage from '../../components/SafeImage';

const MenuItemDetailScreen = ({ route, navigation }) => {
  const { itemId } = route.params;
  const dispatch = useDispatch();
  const { currentItem } = useSelector((state) => state.menu);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    dispatch(fetchMenuItem(itemId));
  }, [itemId]);

  const handleAddToCart = () => {
    if (currentItem) {
      dispatch(addToCart({ menuItem: currentItem, quantity }));
      Alert.alert('Success', 'Item added to cart!', [
        { text: 'Continue Shopping', onPress: () => navigation.goBack() },
        { text: 'View Cart', onPress: () => navigation.navigate('Cart') },
      ]);
    }
  };

  if (!currentItem) {
    return (
      <View style={styles.container}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <SafeImage
        source={currentItem.image || currentItem.imageUrl}
        style={styles.image}
        placeholder={<Ionicons name="fast-food-outline" size={60} color="#ccc" />}
      />
      <View style={styles.content}>
        <Text style={styles.name}>{currentItem.name}</Text>
        <Text style={styles.price}>${currentItem.price.toFixed(2)}</Text>
        <Text style={styles.category}>{currentItem.category}</Text>
        <Text style={styles.description}>{currentItem.description}</Text>

        <View style={styles.quantityContainer}>
          <Text style={styles.quantityLabel}>Quantity:</Text>
          <View style={styles.quantityControls}>
            <TouchableOpacity
              style={styles.quantityButton}
              onPress={() => setQuantity(Math.max(1, quantity - 1))}
            >
              <Ionicons name="remove" size={20} color="#14A800" />
            </TouchableOpacity>
            <Text style={styles.quantityValue}>{quantity}</Text>
            <TouchableOpacity
              style={styles.quantityButton}
              onPress={() => setQuantity(quantity + 1)}
            >
              <Ionicons name="add" size={20} color="#14A800" />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity style={styles.addButton} onPress={handleAddToCart}>
          <Text style={styles.addButtonText}>Add to Cart - ${(currentItem.price * quantity).toFixed(2)}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  image: {
    width: '100%',
    height: 300,
    backgroundColor: '#f5f5f5',
  },
  content: {
    padding: 20,
  },
  name: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  price: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#14A800',
    marginBottom: 10,
  },
  category: {
    fontSize: 16,
    color: '#666',
    textTransform: 'capitalize',
    marginBottom: 15,
  },
  description: {
    fontSize: 16,
    color: '#666',
    lineHeight: 24,
    marginBottom: 30,
  },
  quantityContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },
  quantityLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityValue: {
    fontSize: 20,
    fontWeight: 'bold',
    marginHorizontal: 20,
    minWidth: 30,
    textAlign: 'center',
  },
  addButton: {
    backgroundColor: '#14A800',
    borderRadius: 10,
    padding: 18,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default MenuItemDetailScreen;

