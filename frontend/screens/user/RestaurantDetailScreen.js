import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  SectionList,
  ActivityIndicator,
  ScrollView,
  Modal,
  Animated,
  Dimensions,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';

import api from '../../config/api';
import SafeImage from '../../components/SafeImage';
import { initializeSocket, getSocket } from '../../config/socket';
import {
  addToCart,
  selectCartItemsCount,
  selectCartTotal,
} from '../../redux/slices/cartSlice';

const FILTER_TABS = [
  { id: 'veg', label: 'Veg' },
  { id: 'nonveg', label: 'Non-Veg' },
  { id: 'rating', label: 'Rating 4.0+' },
  { id: 'bogo', label: 'Buy 1 Get 1' },
];

const FAVORITES_KEY = '@cafe_user_favorites';

const RestaurantDetailScreen = ({ route, navigation }) => {
  const { restaurantId } = route.params || {};
  const dispatch = useDispatch();
  const cartVendorId = useSelector((state) => state.cart.vendorId);
  const cartItemCount = useSelector(selectCartItemsCount);
  const cartTotal = useSelector(selectCartTotal);

  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilters, setActiveFilters] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categorySheetVisible, setCategorySheetVisible] = useState(false);
  const [stickyHeight, setStickyHeight] = useState(0);

  const sectionListRef = useRef(null);
  const socketRef = useRef(null);
  const sheetAnim = useRef(new Animated.Value(1)).current;

  const removeFavoriteIfNeeded = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(FAVORITES_KEY);
      if (!stored) return;
      const list = JSON.parse(stored);
      if (!Array.isArray(list)) return;
      if (list.includes(restaurantId)) {
        const filtered = list.filter((id) => id !== restaurantId);
        await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(filtered));
      }
    } catch (err) {
      console.warn('Failed to clean up favorites', err);
    }
  }, [restaurantId]);

  const fetchRestaurant = useCallback(async () => {
    if (!restaurantId) {
      setErrorState('missing');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorState(null);
    try {
      const response = await api.get(`/restaurants/${restaurantId}`);
      const data = response.data?.data;
      setRestaurant(data);
      setErrorState(null);
    } catch (error) {
      console.warn('Failed to load restaurant', error?.response?.status || error.message);
      if (error.response?.status === 404) {
        setErrorState('not_found');
        await removeFavoriteIfNeeded();
      } else {
        setErrorState('generic');
      }
      setRestaurant(null);
    } finally {
      setLoading(false);
    }
  }, [removeFavoriteIfNeeded, restaurantId]);

  const buildSections = useCallback(
    (items = []) => {
      const filtered = items.filter((item) => {
        if (!item.isAvailable) return false;

        if (searchQuery.trim()) {
          const haystack = `${item.name} ${item.description}`.toLowerCase();
          if (!haystack.includes(searchQuery.trim().toLowerCase())) {
            return false;
          }
        }

        if (activeFilters.includes('veg') && !item.isVeg) {
          return false;
        }
        if (activeFilters.includes('nonveg') && item.isVeg) {
          return false;
        }
        if (activeFilters.includes('rating') && (item.rating || 0) < 4) {
          return false;
        }
        if (activeFilters.includes('bogo')) {
          const tag = item.offerTag?.toLowerCase() || '';
          if (!tag.includes('buy') && !tag.includes('b1g1')) {
            return false;
          }
        }

        return true;
      });

      const grouped = filtered.reduce((acc, item) => {
        const key =
          item.menuSection ||
          (item.category
            ? item.category.charAt(0).toUpperCase() + item.category.slice(1)
            : 'Menu');
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(item);
        return acc;
      }, {});

      const builtSections = Object.entries(grouped).map(([title, data]) => ({
        title,
        count: data.length,
        data,
      }));

      setSections(builtSections);
      if (!selectedCategory && builtSections.length) {
        setSelectedCategory(builtSections[0].title);
      }
    },
    [activeFilters, searchQuery, selectedCategory]
  );

  useEffect(() => {
    buildSections(restaurant?.menuItems || []);
  }, [buildSections, restaurant]);

  useEffect(() => {
    fetchRestaurant();
    const socket = initializeSocket();
    socketRef.current = socket;
    if (socket) {
      const reload = (payload = {}) => {
        const match =
          payload.vendorId?.toString?.() === restaurantId ||
          payload.userId?.toString?.() === restaurantId ||
          payload.menuItemId;
        if (match || !payload.vendorId) {
          fetchRestaurant();
        }
      };
      socket.on('restaurantUpdated', reload);
      socket.on('menuUpdated', reload);
    }
    return () => {
      const activeSocket = socket || getSocket();
      if (activeSocket) {
        activeSocket.off('restaurantUpdated');
        activeSocket.off('menuUpdated');
      }
    };
  }, [fetchRestaurant, restaurantId]);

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

  const handleAddToCart = (item) => {
    dispatch(
      addToCart({
        menuItem: item,
        quantity: 1,
      })
    );
    Alert.alert('Added to cart', `${item.name} has been added to your cart.`);
  };

  const openCategorySheet = () => {
    setCategorySheetVisible(true);
    Animated.timing(sheetAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true,
    }).start();
  };

  const closeCategorySheet = () => {
    Animated.timing(sheetAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setCategorySheetVisible(false));
  };

  const scrollToCategory = (title) => {
    const index = sections.findIndex((section) => section.title === title);
    if (index >= 0 && sectionListRef.current) {
      sectionListRef.current.scrollToLocation({
        sectionIndex: index,
        itemIndex: 0,
        animated: true,
        viewPosition: 0,
      });
      setSelectedCategory(title);
      closeCategorySheet();
    }
  };

  const stickyHeader = () => (
    <View
      style={styles.stickyHeader}
      onLayout={(e) => setStickyHeight(e.nativeEvent.layout.height)}
    >
      <View style={styles.detailHeaderRow}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.detailHeaderTitle} numberOfLines={1}>
          {restaurant?.name || 'Restaurant'}
        </Text>
        <View style={styles.headerActions}>
          <Ionicons name="share-outline" size={20} color="#0F172A" />
          <Ionicons name="heart-outline" size={20} color="#0F172A" />
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color="#94A3B8" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search in menu"
          value={searchQuery}
          onChangeText={setSearchQuery}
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
        contentContainerStyle={styles.filterTabs}
      >
        {FILTER_TABS.map((filter) => {
          const active = activeFilters.includes(filter.id);
          return (
            <TouchableOpacity
              key={filter.id}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => toggleFilter(filter.id)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {filter.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryTabs}
      >
        {sections.map((section) => {
          const active = selectedCategory === section.title;
          return (
            <TouchableOpacity
              key={section.title}
              style={[styles.categoryPill, active && styles.categoryPillActive]}
              onPress={() => scrollToCategory(section.title)}
            >
              <Text style={[styles.categoryPillText, active && styles.categoryPillTextActive]}>
                {section.title} ({section.count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderHero = () => (
    <View style={styles.hero}>
      <SafeImage
        source={restaurant?.image || restaurant?.restaurantImage}
        style={styles.heroImage}
        placeholder={<Ionicons name="restaurant" size={32} color="#94A3B8" />}
      />
      <View style={styles.heroMeta}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>{restaurant?.name}</Text>
          <Text style={styles.heroSubtitle}>{restaurant?.location}</Text>
        </View>
        <View style={styles.heroRating}>
          <Ionicons name="star" size={14} color="#fff" />
          <Text style={styles.heroRatingText}>
            {(restaurant?.rating || 4.5).toFixed(1)}
          </Text>
          <Text style={styles.heroRatingSub}>
            {restaurant?.ratingCount ? `(${restaurant.ratingCount}+ ratings)` : ''}
          </Text>
        </View>
      </View>

      <View style={styles.heroChips}>
        <View style={styles.heroChip}>
          <Ionicons name="time-outline" size={16} color="#0F172A" />
          <Text style={styles.heroChipText}>{restaurant?.averageDeliveryTime}</Text>
        </View>
        <View style={styles.heroChip}>
          <Ionicons name="cash-outline" size={16} color="#0F172A" />
          <Text style={styles.heroChipText}>
            ₹{restaurant?.priceForOne || 200} for one
          </Text>
        </View>
        {restaurant?.cuisines?.length ? (
          <View style={styles.heroChip}>
            <Ionicons name="restaurant-outline" size={16} color="#0F172A" />
            <Text style={styles.heroChipText} numberOfLines={1}>
              {restaurant.cuisines.join(', ')}
            </Text>
          </View>
        ) : null}
      </View>

      {restaurant?.offers?.length ? (
        <View style={styles.offerList}>
          {restaurant.offers.map((offer) => (
            <View key={offer._id} style={styles.offerCard}>
              <Ionicons name="pricetag-outline" size={16} color="#14A800" />
              <View style={{ flex: 1 }}>
                <Text style={styles.offerTitle}>{offer.title}</Text>
                <Text style={styles.offerDescription} numberOfLines={2}>
                  {offer.description || 'Limited time offer'}
                </Text>
              </View>
              {offer.code ? (
                <View style={styles.offerCode}>
                  <Text style={styles.offerCodeText}>{offer.code}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );

  const renderMenuItem = ({ item }) => (
    <View style={styles.menuItem}>
      <View style={styles.menuInfo}>
        <View style={styles.menuTitleRow}>
          <View style={[styles.vegIndicator, item.isVeg ? styles.veg : styles.nonVeg]}>
            <View style={[styles.vegDot, item.isVeg ? styles.vegDotGreen : styles.vegDotRed]} />
          </View>
          <Text style={styles.menuItemName} numberOfLines={2}>
            {item.name}
          </Text>
        </View>
        {item.description ? (
          <Text style={styles.menuDescription} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        <View style={styles.menuMetaRow}>
          <Text style={styles.menuPrice}>₹{item.price.toFixed(0)}</Text>
          <Text style={styles.menuRating}>
            <Ionicons name="star" size={12} color="#F59E0B" />{' '}
            {(item.rating || 4.5).toFixed(1)}
          </Text>
        </View>
        {item.offerTag ? (
          <View style={styles.menuOfferTag}>
            <Ionicons name="sparkles-outline" size={12} color="#14A800" />
            <Text style={styles.menuOfferText}>{item.offerTag}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.menuAction}>
        <SafeImage
          source={item.image}
          style={styles.menuImage}
          placeholder={<Ionicons name="image-outline" size={24} color="#94A3B8" />}
        />
        <TouchableOpacity style={styles.addButton} onPress={() => handleAddToCart(item)}>
          <Text style={styles.addButtonText}>ADD</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const viewableConfigRef = useRef({
    viewAreaCoveragePercentThreshold: 40,
    waitForInteraction: true,
  });

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    const sectionHeader = viewableItems.find((item) => item?.section);
    if (sectionHeader?.section?.title) {
      setSelectedCategory(sectionHeader.section.title);
    }
  }).current;

  const renderCategorySheet = () => (
    <Modal visible={categorySheetVisible} transparent animationType="fade">
      <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={closeCategorySheet}>
        <Animated.View
          style={[
            styles.categorySheet,
            {
              transform: [
                {
                  translateY: sheetAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Dimensions.get('window').height * 0.6],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Menu Categories</Text>
          {sections.map((section) => (
            <TouchableOpacity
              key={section.title}
              style={styles.sheetRow}
              onPress={() => scrollToCategory(section.title)}
            >
              <Text style={styles.sheetRowTitle}>{section.title}</Text>
              <Text style={styles.sheetRowCount}>{section.count}</Text>
            </TouchableOpacity>
          ))}
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  if (errorState) {
    const isNotFound = errorState === 'not_found';
    return (
      <View style={styles.errorContainer}>
        <Ionicons
          name={isNotFound ? 'storefront-outline' : 'wifi'}
          size={42}
          color="#94A3B8"
        />
        <Text style={styles.errorTitle}>
          {isNotFound ? 'Restaurant not found' : 'Unable to load restaurant'}
        </Text>
        <Text style={styles.errorSubtitle}>
          {isNotFound
            ? 'This restaurant may have been removed or is no longer available.'
            : 'Please check your connection or try again in a moment.'}
        </Text>
        <View style={styles.errorActions}>
          <TouchableOpacity style={styles.errorButtonSecondary} onPress={() => navigation.goBack()}>
            <Text style={styles.errorButtonSecondaryText}>Go Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.errorButtonPrimary}
            onPress={() => {
              setErrorState(null);
              fetchRestaurant();
            }}
          >
            <Text style={styles.errorButtonPrimaryText}>
              {isNotFound ? 'Browse Restaurants' : 'Retry'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!restaurant) {
    return null;
  }

  const restaurantIdString = restaurant?._id?.toString?.();
  const cartVendorMatches =
    !cartVendorId || !restaurantIdString
      ? true
      : cartVendorId?.toString?.() === restaurantIdString;
  const hasCartItems = cartItemCount > 0;
  const bottomPadding = hasCartItems ? 220 : 120;

  return (
    <View style={styles.container}>
      {stickyHeader()}
      <SectionList
        ref={sectionListRef}
        sections={sections}
        keyExtractor={(item) => item._id}
        renderItem={renderMenuItem}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderTitle}>{section.title}</Text>
            <Text style={styles.sectionHeaderCount}>{section.count} items</Text>
          </View>
        )}
        ListHeaderComponent={renderHero}
        contentContainerStyle={{ paddingBottom: bottomPadding, paddingTop: stickyHeight }}
        stickySectionHeadersEnabled
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewableConfigRef.current}
        ListEmptyComponent={
          !loading &&
          !errorState && (
            <View style={styles.emptyMenu}>
              <Ionicons name="fast-food-outline" size={32} color="#94A3B8" />
              <Text style={styles.emptyMenuTitle}>Menu coming soon</Text>
              <Text style={styles.emptyMenuSubtitle}>
                This restaurant hasn’t shared its dishes yet. Please check back later.
              </Text>
            </View>
          )
        }
      />

      {hasCartItems && (
        <View style={[styles.cartBar, !cartVendorMatches && styles.cartBarWarning]}>
          <View style={styles.cartInfo}>
            <Text style={styles.cartLabel}>
              {cartVendorMatches
                ? `${cartItemCount} item${cartItemCount > 1 ? 's' : ''} in cart`
                : 'Cart has items from another restaurant'}
            </Text>
            <Text style={styles.cartTotalText}>
              {cartVendorMatches ? `$${cartTotal.toFixed(2)}` : 'Review cart to continue'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.cartButton, !cartVendorMatches && styles.cartButtonWarning]}
            onPress={() => navigation.navigate('Cart')}
          >
            <Text style={styles.cartButtonText}>
              {cartVendorMatches ? 'View Cart' : 'Review Cart'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity
        style={[styles.categoryFab, hasCartItems && styles.categoryFabRaised]}
        onPress={openCategorySheet}
      >
        <Ionicons name="menu-outline" size={18} color="#fff" />
        <Text style={styles.categoryFabText}>MENU</Text>
      </TouchableOpacity>

      {renderCategorySheet()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stickyHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#F8FAFC',
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
    zIndex: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  detailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    padding: 6,
    marginRight: 10,
    marginTop: 30,
  },
  detailHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    marginTop: 30,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 30,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 14,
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
    fontSize: 14,
    color: '#0F172A',
  },
  filterTabs: {
    paddingVertical: 12,
    gap: 10,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#fff',
  },
  filterChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterChipText: {
    color: '#475569',
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  categoryTabs: {
    paddingBottom: 8,
    gap: 10,
  },
  categoryPill: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPillActive: {
    backgroundColor: '#14A800',
    borderColor: '#14A800',
  },
  categoryPillText: {
    color: '#475569',
    fontWeight: '600',
  },
  categoryPillTextActive: {
    color: '#fff',
  },
  hero: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 12,
    backgroundColor: '#fff',
  },
  heroImage: {
    width: '100%',
    height: 180,
    borderRadius: 20,
    marginBottom: 16,
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  heroSubtitle: {
    color: '#475569',
    fontSize: 14,
  },
  heroRating: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    alignItems: 'center',
  },
  heroRatingText: {
    color: '#fff',
    fontWeight: '700',
  },
  heroRatingSub: {
    color: '#E2E8F0',
    fontSize: 11,
  },
  heroChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#EDF2FF',
  },
  heroChipText: {
    color: '#0F172A',
    fontWeight: '600',
  },
  offerList: {
    gap: 12,
  },
  offerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    padding: 12,
  },
  offerTitle: {
    fontWeight: '700',
    color: '#14532D',
  },
  offerDescription: {
    color: '#166534',
    fontSize: 12,
  },
  offerCode: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  offerCodeText: {
    color: '#166534',
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F8FAFC',
  },
  sectionHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionHeaderCount: {
    color: '#94A3B8',
    fontSize: 13,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuInfo: {
    flex: 1,
    paddingRight: 12,
  },
  menuTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  vegIndicator: {
    width: 16,
    height: 16,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  veg: {
    borderColor: '#15803D',
  },
  nonVeg: {
    borderColor: '#B91C1C',
  },
  vegDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  vegDotGreen: {
    backgroundColor: '#15803D',
  },
  vegDotRed: {
    backgroundColor: '#B91C1C',
  },
  menuItemName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  menuDescription: {
    color: '#64748B',
    fontSize: 13,
  },
  menuMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  menuPrice: {
    fontWeight: '700',
    color: '#0F172A',
  },
  menuRating: {
    color: '#475569',
    fontSize: 12,
  },
  menuOfferTag: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  menuOfferText: {
    color: '#14A800',
    fontSize: 12,
    fontWeight: '700',
  },
  menuAction: {
    width: 120,
    alignItems: 'center',
    gap: 8,
  },
  menuImage: {
    width: 110,
    height: 90,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  addButton: {
    borderWidth: 1,
    borderColor: '#14A800',
    borderRadius: 18,
    paddingHorizontal: 24,
    paddingVertical: 6,
  },
  addButtonText: {
    color: '#14A800',
    fontWeight: '700',
  },
  cartBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 30,
    backgroundColor: '#0F172A',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  cartInfo: {
    flex: 1,
    paddingRight: 12,
  },
  cartLabel: {
    color: '#E2E8F0',
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  cartTotalText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  cartButton: {
    backgroundColor: '#14A800',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  cartButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  cartBarWarning: {
    backgroundColor: '#7F1D1D',
  },
  cartButtonWarning: {
    backgroundColor: '#F97316',
  },
  categoryFab: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  categoryFabRaised: {
    bottom: 110,
  },
  categoryFabText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.3)',
    justifyContent: 'flex-end',
  },
  categorySheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
    minHeight: Dimensions.get('window').height * 0.4,
  },
  sheetHandle: {
    width: 60,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
  },
  sheetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sheetRowTitle: {
    fontSize: 16,
    color: '#0F172A',
  },
  sheetRowCount: {
    fontWeight: '600',
    color: '#475569',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 14,
    color: '#475569',
    textAlign: 'center',
  },
  errorActions: {
    flexDirection: 'row',
    gap: 12,
  },
  errorButtonSecondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5F5',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  errorButtonSecondaryText: {
    color: '#0F172A',
    fontWeight: '600',
  },
  errorButtonPrimary: {
    flex: 1,
    backgroundColor: '#14A800',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  errorButtonPrimaryText: {
    color: '#fff',
    fontWeight: '700',
  },
  emptyMenu: {
    paddingHorizontal: 24,
    paddingVertical: 60,
    alignItems: 'center',
    gap: 12,
  },
  emptyMenuTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptyMenuSubtitle: {
    textAlign: 'center',
    color: '#475569',
    fontSize: 14,
  },
});

export default RestaurantDetailScreen;

