import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';


import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

import api from '../../config/api';
import { logout } from '../../redux/slices/authSlice';
import { initializeSocket, getSocket } from '../../config/socket';
import SafeImage from '../../components/SafeImage';
import { clearCart, selectCartItemsCount, selectCartTotal } from '../../redux/slices/cartSlice';

const CATEGORY_FILTERS = [
  { id: 'all', name: 'All', icon: 'grid-outline' },
  { id: 'pizza', name: 'Pizza', icon: 'pizza-outline' },
  { id: 'thali', name: 'Thali', icon: 'restaurant-outline' },
  { id: 'veg', name: 'Veg Meals', icon: 'leaf-outline' },
  { id: 'dessert', name: 'Dessert', icon: 'ice-cream-outline' },
  { id: 'beverage', name: 'Beverages', icon: 'cafe-outline' },
  { id: 'snacks', name: 'Snacks', icon: 'fast-food-outline' },
];

const LIST_FILTERS = [
  { id: 'veg', label: 'Veg' },
  { id: 'nonveg', label: 'Non-Veg' },
  { id: 'rating', label: 'Rating 4.0+' },
  { id: 'offers', label: 'Buy 1 Get 1' },
];

const FAVORITES_KEY = '@cafe_user_favorites';

const HomeScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const cartItems = useSelector((state) => state.cart.items);
  const cartTotal = useSelector(selectCartTotal);
  const cartItemsCount = useSelector(selectCartItemsCount);

  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeFilters, setActiveFilters] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const searchInputRef = useRef(null);
  const [searchFocused, setSearchFocused] = useState(false);

  const socketRef = useRef(null);

  const fetchRestaurants = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/restaurants');
      setRestaurants(response.data?.data || []);
    } catch (error) {
      console.error('Failed to load restaurants', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!restaurants.length) return;

    setFavorites((prev) => {
      if (!prev.length) return prev;
      const filtered = prev.filter((id) => restaurants.some((r) => r._id === id));
      if (filtered.length !== prev.length) {
        AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(filtered)).catch((err) =>
          console.warn('Unable to sync favorites cache', err)
        );
      }
      return filtered;
    });
  }, [restaurants]);

  const loadFavorites = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(FAVORITES_KEY);
      if (stored) {
        setFavorites(JSON.parse(stored));
      }
    } catch (error) {
      console.warn('Unable to load favorites', error);
    }
  }, []);

  const saveFavorites = async (nextFavorites) => {
    try {
      await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(nextFavorites));
    } catch (error) {
      console.warn('Unable to save favorites', error);
    }
  };

  const toggleFavorite = (restaurantId) => {
    setFavorites((prev) => {
      const exists = prev.includes(restaurantId);
      const next = exists ? prev.filter((id) => id !== restaurantId) : [...prev, restaurantId];
      saveFavorites(next);
      return next;
    });
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchRestaurants();
  };

  const getCurrentLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationLoading(false);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;

      try {
        const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
        const formatted =
          geocode[0]?.name ||
          `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
        setCurrentLocation({
          latitude,
          longitude,
          address: formatted,
        });
      } catch (error) {
        setCurrentLocation({
          latitude,
          longitude,
          address: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
        });
      }
    } catch (error) {
      console.error('Location error', error);
    } finally {
      setLocationLoading(false);
    }
  }, []);

  const initializeRealtime = useCallback(() => {
    const socket = initializeSocket();
    socketRef.current = socket;
    if (!socket) return;

    const reload = () => fetchRestaurants();
    socket.on('restaurantUpdated', reload);
    socket.on('profileUpdated', reload);
    socket.on('menuUpdated', reload);
    socket.on('restaurantStatusChange', reload);
  }, [fetchRestaurants]);

  useEffect(() => {
    loadFavorites();
    fetchRestaurants();
    getCurrentLocation();
    initializeRealtime();

    return () => {
      const socket = socketRef.current || getSocket();
      if (socket) {
        socket.off('restaurantUpdated');
        socket.off('profileUpdated');
        socket.off('menuUpdated');
        socket.off('restaurantStatusChange');
      }
    };
  }, [fetchRestaurants, getCurrentLocation, initializeRealtime, loadFavorites]);

  useFocusEffect(
    useCallback(() => {
      fetchRestaurants();
    }, [fetchRestaurants])
  );

  const calculateDistance = useCallback(
    (restaurant) => {
      if (
        !currentLocation?.latitude ||
        !restaurant.latitude ||
        !restaurant.longitude
      ) {
        return null;
      }

      const toRad = (value) => (value * Math.PI) / 180;
      const R = 6371;
      const dLat = toRad(restaurant.latitude - currentLocation.latitude);
      const dLon = toRad(restaurant.longitude - currentLocation.longitude);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(currentLocation.latitude)) *
          Math.cos(toRad(restaurant.latitude)) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return (R * c).toFixed(1);
    },
    [currentLocation]
  );

  const filteredRestaurants = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    return restaurants.filter((restaurant) => {
      let matchesCategory = true;
      if (selectedCategory !== 'all') {
        const cuisines = restaurant.cuisines?.join(' ').toLowerCase() || '';
        const sections = restaurant.menuCategories
          ?.map((section) => section.title?.toLowerCase())
          .join(' ');
        matchesCategory =
          cuisines.includes(selectedCategory) ||
          sections?.includes(selectedCategory) ||
          restaurant.name?.toLowerCase().includes(selectedCategory);
      }

      let matchesSearch = true;
      if (normalizedSearch) {
        const haystack = `${restaurant.name} ${restaurant.location} ${
          restaurant.cuisines?.join(' ') || ''
        }`.toLowerCase();
        matchesSearch = haystack.includes(normalizedSearch);
      }

      let matchesFilters = true;
      if (activeFilters.includes('veg')) {
        matchesFilters = restaurant.menuItems?.some((item) => item.isVeg);
      }
      if (matchesFilters && activeFilters.includes('nonveg')) {
        matchesFilters = restaurant.menuItems?.some((item) => item.isVeg === false);
      }
      if (matchesFilters && activeFilters.includes('rating')) {
        matchesFilters = (restaurant.rating || 0) >= 4;
      }
      if (matchesFilters && activeFilters.includes('offers')) {
        matchesFilters = (restaurant.offers || []).length > 0;
      }

      return matchesCategory && matchesSearch && matchesFilters;
    });
  }, [restaurants, selectedCategory, searchQuery, activeFilters]);

  const sortedRestaurants = useMemo(() => {
    const withStatus = filteredRestaurants.map((restaurant) => ({
      ...restaurant,
      isOpen: restaurant.isOpen !== false,
    }));
    return withStatus.sort((a, b) => Number(b.isOpen) - Number(a.isOpen));
  }, [filteredRestaurants]);

  const toggleFilter = (filterId) => {
    setActiveFilters((prev) => {
      if (prev.includes(filterId)) {
        return prev.filter((id) => id !== filterId);
      }
      if (filterId === 'veg') {
        return [...prev.filter((id) => id !== 'nonveg'), filterId];
      }
      if (filterId === 'nonveg') {
        return [...prev.filter((id) => id !== 'veg'), filterId];
      }
      return [...prev, filterId];
    });
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await dispatch(logout());
          navigation.reset({
            index: 0,
            routes: [{ name: 'Auth' }],
          });
        },
      },
    ]);
  };

  const renderRestaurantCard = ({ item }) => {
    const distance = calculateDistance(item);
    const isFavorite = favorites.includes(item._id);
    const bestOffer = item.offers?.[0];
    const isOpen = item.isOpen !== false;

    return (
      <TouchableOpacity
        style={[styles.restaurantCard, !isOpen && styles.restaurantCardClosed]}
        onPress={() => navigation.navigate('RestaurantDetail', { restaurantId: item._id })}
      >
        <View style={styles.bannerWrapper}>
          <SafeImage
            source={item.image || item.restaurantImage}
            style={styles.restaurantBanner}
            placeholder={<Ionicons name="image-outline" size={32} color="#94A3B8" />}
          />
          <TouchableOpacity
            style={styles.bookmarkButton}
            onPress={() => toggleFavorite(item._id)}
          >
            <Ionicons
              name={isFavorite ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={isFavorite ? '#0F172A' : '#FFF'}
            />
          </TouchableOpacity>
          {bestOffer && (
            <View style={styles.offerBadge}>
              <Ionicons name="pricetag-outline" size={12} color="#fff" />
              <Text style={styles.offerBadgeText} numberOfLines={1}>
                {bestOffer.title || 'Special Offer'}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.restaurantName} numberOfLines={1}>
            {item.name}
          </Text>
          <View style={styles.ratingPill}>
            <Ionicons name="star" size={12} color="#fff" />
            <Text style={styles.ratingText}>{(item.rating || 4.5).toFixed(1)}</Text>
            {item.ratingCount ? (
              <Text style={styles.ratingCount}>({item.ratingCount}+)</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusBadge,
              isOpen ? styles.statusBadgeOpen : styles.statusBadgeClosed,
            ]}
          >
            <Text style={isOpen ? styles.statusBadgeTextOpen : styles.statusBadgeTextClosed}>
              {isOpen ? 'Open' : 'Closed'}
            </Text>
          </View>
          {distance && (
            <View style={styles.detailItem}>
              <Ionicons name="navigate-outline" size={14} color="#475569" />
              <Text style={styles.detailText}>{distance} km</Text>
            </View>
          )}
        </View>

        <Text style={styles.restaurantMeta} numberOfLines={1}>
          {item.cuisines?.length ? item.cuisines.join(' • ') : 'Chef curated menu'}
        </Text>

        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <Ionicons name="time-outline" size={14} color="#475569" />
            <Text style={styles.detailText}>{item.averageDeliveryTime || '30-35 mins'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="cash-outline" size={14} color="#475569" />
            <Text style={styles.detailText}>₹{item.priceForOne || 200} for one</Text>
          </View>
        </View>

        {bestOffer ? (
          <View style={styles.offerRow}>
            <Ionicons name="gift-outline" size={14} color="#0F172A" />
            <Text style={styles.offerText} numberOfLines={1}>
              {bestOffer.description || 'Limited time deal'}
            </Text>
          </View>
        ) : (
          <View style={styles.offerPlaceholder}>
            <Text style={styles.offerPlaceholderText}>Earn bonus Swiggy coins</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Hello {user?.name?.split(' ')[0] || 'Foodie'} 👋</Text>
          <TouchableOpacity
            style={styles.locationChip}
            onPress={() => navigation.navigate('LocationSelection')}
          >
            <Ionicons name="location-outline" size={16} color="#14A800" />
            <Text style={styles.locationText} numberOfLines={1}>
              {locationLoading
                ? 'Locating...'
                : currentLocation?.address || 'Set delivery location'}
            </Text>
            <Ionicons name="chevron-down" size={14} color="#94A3B8" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.avatarButton}
          onPress={() => navigation.navigate('Profile')}
        >
          {user?.profilePicture ? (
            <SafeImage source={user.profilePicture} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarInitial}>
              <Text style={styles.avatarInitialText}>
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color="#94A3B8" />
        <TextInput
          ref={searchInputRef}
          style={styles.searchInput}
          placeholder="Search restaurant or dish"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#94A3B8" />
          </TouchableOpacity>
        ) : (
          <Ionicons name="mic-outline" size={18} color="#94A3B8" />
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryRow}
      >
        {CATEGORY_FILTERS.map((category) => {
          const active = selectedCategory === category.id;
          return (
            <TouchableOpacity
              key={category.id}
              style={[styles.categoryChip, active && styles.categoryChipActive]}
              onPress={() => setSelectedCategory(category.id)}
            >
              <Ionicons
                name={category.icon}
                size={16}
                color={active ? '#fff' : '#475569'}
              />
              <Text style={[styles.categoryChipLabel, active && styles.categoryChipLabelActive]}>
                {category.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersRow}
      >
        {LIST_FILTERS.map((filter) => {
          const active = activeFilters.includes(filter.id);
          return (
            <TouchableOpacity
              key={filter.id}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => toggleFilter(filter.id)}
            >
              <Ionicons
                name={active ? 'checkmark-circle' : 'ellipse-outline'}
                size={14}
                color={active ? '#fff' : '#475569'}
              />
              <Text style={[styles.filterChipLabel, active && styles.filterChipLabelActive]}>
                {filter.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <TouchableOpacity style={styles.offerBanner}>
        <View style={styles.offerIcon}>
          <Ionicons name="sparkles-outline" size={18} color="#0F172A" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.offerBannerTitle}>Meals under ₹300</Text>
          <Text style={styles.offerBannerSubtitle}>Top combos handpicked for you</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#0F172A" />
      </TouchableOpacity>
    </View>
  );

  const hasCartItems = cartItems.length > 0;

  const renderCartSummary = () => {
    if (!hasCartItems) return null;
    const firstItem = cartItems[0];
  return (
      <View style={styles.cartBar}>
        <View style={styles.cartBarLeft}>
          <SafeImage
            source={firstItem?.image}
            style={styles.cartThumbnail}
            placeholder={<Ionicons name="fast-food-outline" size={20} color="#94A3B8" />}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.cartRestaurant} numberOfLines={1}>
              {firstItem?.name || 'Items in cart'}
            </Text>
            <Text style={styles.cartMeta}>
              {cartItemsCount} item{cartItemsCount > 1 ? 's' : ''} • ₹{cartTotal.toFixed(0)}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.cartCheckoutButton}
          onPress={() => navigation.navigate('Checkout')}
        >
          <Text style={styles.cartCheckoutText}>Checkout</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cartRemoveButton}
          onPress={() =>
            Alert.alert('Clear cart?', 'This will remove all items from your cart.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear', style: 'destructive', onPress: () => dispatch(clearCart()) },
            ])
          }
        >
          <Ionicons name="trash-outline" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    );
  };

  useEffect(() => {
    if (searchFocused && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchQuery, searchFocused]);

  const safeRestaurants = useMemo(
    () => sortedRestaurants.filter((item) => item && typeof item === 'object'),
    [sortedRestaurants]
  );

  return (
      <View style={styles.container}>
        <FlatList
        data={safeRestaurants}
        keyExtractor={(item, index) => item?._id || `restaurant-${index}`}
          ListHeaderComponent={renderHeader}
          renderItem={renderRestaurantCard}
        contentContainerStyle={{ paddingBottom: hasCartItems ? 160 : 32 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#14A800" />
          }
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={{ marginTop: 40 }} color="#14A800" />
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="fast-food-outline" size={28} color="#94A3B8" />
                <Text style={styles.emptyTitle}>No restaurants found</Text>
                <Text style={styles.emptySubtitle}>
                  Try adjusting your filters or search for another cuisine.
                </Text>
              </View>
            )
          }
        />

      <TouchableOpacity
        style={[styles.logoutFab, hasCartItems && styles.logoutFabRaised]}
        onPress={handleLogout}
      >
          <Ionicons name="log-out-outline" size={20} color="#fff" />
        </TouchableOpacity>
      {renderCartSummary()}
      </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  greeting: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
    marginTop: 50,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: {
    flex: 1,
    color: '#475569',
    fontWeight: '600',
  },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 50
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  avatarInitial: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitialText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
  },
  categoryRow: {
    paddingVertical: 16,
    gap: 10,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    backgroundColor: '#fff',
  },
  categoryChipActive: {
    backgroundColor: '#14A800',
    borderColor: '#14A800',
  },
  categoryChipLabel: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  categoryChipLabelActive: {
    color: '#fff',
  },
  filtersRow: {
    paddingBottom: 12,
    gap: 10,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CBD5F5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#fff',
  },
  filterChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterChipLabel: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  filterChipLabelActive: {
    color: '#fff',
  },
  offerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#E0EAFF',
    borderRadius: 18,
    padding: 16,
    marginTop: 10,
  },
  offerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offerBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  offerBannerSubtitle: {
    color: '#475569',
    fontSize: 13,
  },
  restaurantCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  restaurantCardClosed: {
    opacity: 0.85,
  },
  bannerWrapper: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  restaurantBanner: {
    width: '100%',
    height: 170,
  },
  bookmarkButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(15,23,42,0.6)',
    borderRadius: 18,
    padding: 8,
  },
  offerBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(20,168,0,0.9)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  offerBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  restaurantName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    marginRight: 12,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  ratingText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  ratingCount: {
    color: '#fff',
    fontSize: 10,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  statusBadge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusBadgeOpen: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgeClosed: {
    backgroundColor: '#FEE2E2',
  },
  statusBadgeTextOpen: {
    color: '#15803D',
    fontWeight: '700',
    fontSize: 12,
  },
  statusBadgeTextClosed: {
    color: '#B91C1C',
    fontWeight: '700',
    fontSize: 12,
  },
  restaurantMeta: {
    paddingHorizontal: 16,
    paddingTop: 6,
    color: '#475569',
    fontSize: 13,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  offerText: {
    color: '#0F172A',
    fontWeight: '600',
    flex: 1,
  },
  offerPlaceholder: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  offerPlaceholderText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  emptyState: {
    marginTop: 40,
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptySubtitle: {
    color: '#475569',
    textAlign: 'center',
    fontSize: 14,
  },
  logoutFab: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  logoutFabRaised: {
    bottom: 120,
  },
  cartBar: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: '#0F172A',
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
    gap: 12,
  },
  cartBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  cartThumbnail: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#1E293B',
  },
  cartRestaurant: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  cartMeta: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
  },
  cartCheckoutButton: {
    backgroundColor: '#14A800',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  cartCheckoutText: {
    color: '#fff',
    fontWeight: '700',
  },
  cartRemoveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default HomeScreen;
