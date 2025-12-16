import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMenuItems } from '../../redux/slices/menuSlice';
import { Ionicons } from '@expo/vector-icons';
import SafeImage from '../../components/SafeImage';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../config/api';
import { CustomModal, ActionButton } from '../../components/Modal';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';

const MenuManagementScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { items, loading } = useSelector((state) => state.menu);
  const { user } = useSelector((state) => state.auth);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');

  const fetchCategories = useCallback(async () => {
    setCategoriesLoading(true);
    try {
      const response = await api.get('/vendor/categories');
      setCategories(response.data?.data || []);
    } catch (error) {
      Alert.alert('Error', 'Failed to load categories');
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

 
  const loadMenuItems = useCallback(
  (categoryFilter) => {

    // ✅ Fix: Stop function if user not loaded yet
    if (!user?.id) {
      console.warn("User not ready yet, skipping menu fetch");
      return;
    }

    const params = { vendorId: user.id };

    const appliedCategory = categoryFilter ?? selectedCategory;
    if (appliedCategory && appliedCategory !== 'all') {
      params.categoryId = appliedCategory;
    }

    dispatch(fetchMenuItems(params));
  },
  [dispatch, selectedCategory, user?.id]
);


  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

 useEffect(() => {
  if (user?.id) {
    loadMenuItems();
  }
}, [user?.id, loadMenuItems]);


  useFocusEffect(
    useCallback(() => {
      loadMenuItems();
      fetchCategories();
    }, [loadMenuItems, fetchCategories])
  );

  const handleFilterPress = (categoryId) => {
    setSelectedCategory(categoryId);
    loadMenuItems(categoryId);
  };

  const handleDeleteClick = (item) => {
    setSelectedItem(item);
    setDeleteModalVisible(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedItem) return;
    try {
      await api.delete(`/menu/${selectedItem._id}`);
      Alert.alert('Success', 'Menu item deleted');
      setDeleteModalVisible(false);
      setSelectedItem(null);
      loadMenuItems();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to delete item');
    }
  };

  const handleViewDetails = (item) => {
    setSelectedItem(item);
    setViewModalVisible(true);
  };

  const filterOptions = [{ _id: 'all', name: 'All' }, ...categories];

  const renderMenuItem = ({ item }) => (
    <View style={styles.menuItem}>
      <TouchableOpacity style={styles.itemContent} onPress={() => handleViewDetails(item)}>
        <SafeImage
          source={item.image || item.imageUrl}
          style={styles.itemImage}
          placeholder={<Ionicons name="fast-food-outline" size={30} color={COLORS.gray400} />}
        />
        <View style={styles.itemInfo}>
          <View style={styles.itemHeader}>
            <Text style={styles.itemName}>{item.name}</Text>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: item.isAvailable ? COLORS.success : COLORS.error },
              ]}
            />
          </View>
          <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
          <View style={styles.itemRatingRow}>
            <Ionicons name="star" size={14} color="#FFB800" />
            <Text style={styles.itemRating}>
              {item.rating ? item.rating.toFixed(1) : 'N/A'} ({item.ratingCount || 0})
            </Text>
          </View>
          <Text style={styles.itemCategory}>
            {item.categoryName || item.category || 'Uncategorized'}
          </Text>
        </View>
      </TouchableOpacity>
      <View style={styles.itemFooter}>
        <View style={styles.tagPill}>
          <Ionicons name="flame-outline" size={14} color={COLORS.gray600} />
          <Text style={styles.tagText}>{item.menuSection || 'Recommended'}</Text>
        </View>
        <View style={styles.itemActions}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate('AddEditMenuItem', { itemId: item._id })}
          >
            <Ionicons name="create-outline" size={16} color={COLORS.primary} />
            <Text style={styles.actionText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.deleteButton} onPress={() => handleDeleteClick(item)}>
            <Ionicons name="trash-outline" size={16} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Menu Management</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => navigation.navigate('AddEditMenuItem')}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {filterOptions.map((option) => (
            <TouchableOpacity
              key={option._id}
              style={[
                styles.filterChip,
                selectedCategory === option._id && styles.filterChipActive,
              ]}
              onPress={() => handleFilterPress(option._id)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  selectedCategory === option._id && styles.filterChipTextActive,
                ]}
              >
                {option.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={items}
        renderItem={renderMenuItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMenuItems} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="restaurant-outline" size={28} color={COLORS.gray400} />
            <Text style={styles.emptyText}>No menu items yet</Text>
            <Text style={styles.emptySubText}>
              Tap the + button to start building your menu.
            </Text>
          </View>
        }
      />

      <CustomModal
        visible={deleteModalVisible}
        onClose={() => {
          setDeleteModalVisible(false);
          setSelectedItem(null);
        }}
        title="Delete Menu Item"
      >
        {selectedItem && (
          <View>
            <Text style={styles.modalText}>
              Are you sure you want to delete "{selectedItem.name}"? This action cannot be undone.
            </Text>
            <View style={styles.modalActions}>
              <ActionButton
                label="Cancel"
                variant="secondary"
                onPress={() => {
                  setDeleteModalVisible(false);
                  setSelectedItem(null);
                }}
                style={styles.modalButton}
              />
              <ActionButton
                label="Delete"
                variant="danger"
                icon="trash-outline"
                onPress={handleDeleteConfirm}
                style={styles.modalButton}
              />
            </View>
          </View>
        )}
      </CustomModal>

      <CustomModal
        visible={viewModalVisible}
        onClose={() => {
          setViewModalVisible(false);
          setSelectedItem(null);
        }}
        title="Menu Item Details"
      >
        {selectedItem && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalImageContainer}>
              <SafeImage
                source={selectedItem.image || selectedItem.imageUrl}
                style={styles.modalImage}
                placeholder={<Ionicons name="fast-food-outline" size={40} color={COLORS.gray300} />}
              />
            </View>
            <View style={styles.modalInfoSection}>
              <Text style={styles.modalItemName}>{selectedItem.name}</Text>
              <Text style={styles.modalItemPrice}>${selectedItem.price.toFixed(2)}</Text>
              <Text style={styles.modalItemDescription}>
                {selectedItem.description || 'No description'}
              </Text>
              <View style={styles.modalInfoRow}>
                <Text style={styles.modalInfoLabel}>Category:</Text>
                <Text style={styles.modalInfoValue}>
                  {selectedItem.categoryName || selectedItem.category || 'Uncategorized'}
                </Text>
              </View>
              <View style={styles.modalInfoRow}>
                <Text style={styles.modalInfoLabel}>Status:</Text>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: selectedItem.isAvailable ? COLORS.success : COLORS.error },
                  ]}
                >
                  <Text style={styles.statusBadgeText}>
                    {selectedItem.isAvailable ? 'Available' : 'Unavailable'}
                  </Text>
                </View>
              </View>
              {selectedItem.isVeg !== undefined && (
                <View style={styles.modalInfoRow}>
                  <Text style={styles.modalInfoLabel}>Type:</Text>
                  <Text style={styles.modalInfoValue}>
                    {selectedItem.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.modalActions}>
              <ActionButton
                label="Edit Item"
                icon="create-outline"
                onPress={() => {
                  setViewModalVisible(false);
                  navigation.navigate('AddEditMenuItem', { itemId: selectedItem._id });
                }}
              />
            </View>
          </ScrollView>
        )}
      </CustomModal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.gray100,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  addButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterRow: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  filterChip: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.white,
    borderRadius: 999,
    marginRight: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
  },
  filterChipTextActive: {
    color: COLORS.white,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  menuItem: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOWS.soft,
  },
  itemContent: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  itemImage: {
    width: 84,
    height: 84,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.gray100,
  },
  itemInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.gray900,
    flex: 1,
    marginRight: SPACING.sm,
  },
  itemPrice: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '700',
  },
  itemRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    marginBottom: 4,
  },
  itemRating: {
    fontSize: 13,
    color: COLORS.gray700,
    fontWeight: '600',
  },
  itemCategory: {
    fontSize: 13,
    color: COLORS.gray600,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  itemFooter: {
    marginTop: SPACING.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: 999,
    backgroundColor: COLORS.gray100,
    gap: SPACING.xs,
  },
  tagText: {
    fontSize: 13,
    color: COLORS.gray700,
    fontWeight: '600',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.primary,
    gap: SPACING.xs,
  },
  deleteButton: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
  emptyContainer: {
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray800,
  },
  emptySubText: {
    fontSize: 14,
    color: COLORS.gray500,
    textAlign: 'center',
  },
  modalText: {
    fontSize: 16,
    color: COLORS.gray800,
    marginBottom: SPACING.lg,
    lineHeight: 22,
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.md,
  },
  modalButton: {
    flex: 1,
  },
  modalImageContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  modalImage: {
    width: 220,
    height: 220,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.gray100,
  },
  modalInfoSection: {
    marginBottom: SPACING.lg,
  },
  modalItemName: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: SPACING.xs,
  },
  modalItemPrice: {
    fontSize: 20,
    color: COLORS.primary,
    fontWeight: '700',
    marginBottom: SPACING.sm,
  },
  modalItemDescription: {
    fontSize: 15,
    color: COLORS.gray600,
    marginBottom: SPACING.md,
    lineHeight: 22,
  },
  modalInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  modalInfoLabel: {
    fontSize: 14,
    color: COLORS.gray600,
    fontWeight: '600',
    marginRight: SPACING.xs,
  },
  modalInfoValue: {
    fontSize: 15,
    color: COLORS.gray900,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.md,
  },
  statusBadgeText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
});

export default MenuManagementScreen;

