import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Switch,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import SafeImage from '../../components/SafeImage';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';

const AddEditMenuItemScreen = ({ route, navigation }) => {
  const imageMediaType = ImagePicker.MediaType ? ImagePicker.MediaType.Images : ImagePicker.MediaTypeOptions.Images;
  const { itemId } = route.params || {};
  const [loading, setLoading] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    categoryId: '',
    categoryName: '',
    menuSection: 'Recommended',
    price: '',
    preparationTime: '15',
    isVeg: true,
    offerTag: '',
    image: null,
  });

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

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    if (itemId) {
      loadMenuItem();
    }
  }, [itemId]);

  const loadMenuItem = async () => {
    try {
      const response = await api.get(`/menu/${itemId}`);
      const item = response.data.data;
      setFormData((prev) => ({
        ...prev,
            name: item.name,
            description: item.description || '',
        categoryId: item.categoryId || '',
        categoryName: item.categoryName || item.category || '',
        menuSection: item.menuSection || item.categoryName || 'Recommended',
        price: item.price?.toString() || '',
            preparationTime: item.preparationTime?.toString() || '15',
            isVeg: item.isVeg ?? true,
            offerTag: item.offerTag || '',
        image: item.image || item.imageUrl || null,
      }));
    } catch (error) {
      Alert.alert('Error', 'Failed to load menu item');
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: imageMediaType,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setFormData((prev) => ({ ...prev, image: result.assets[0] }));
    }
  };

  const handleCategorySelect = (category) => {
    setFormData((prev) => ({
      ...prev,
      categoryId: category._id,
      categoryName: category.name,
    }));
    setCategoryModalVisible(false);
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      Alert.alert('Validation', 'Please enter a category name');
      return;
    }
    setCreatingCategory(true);
    try {
      const response = await api.post('/vendor/create-category', { name: newCategoryName.trim() });
      const created = response.data?.data;
      setCategories((prev) => [created, ...prev]);
      handleCategorySelect(created);
      setNewCategoryName('');
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to create category');
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.price || !formData.categoryId) {
      Alert.alert('Error', 'Please fill in required fields and select a category.');
      return;
    }

    setLoading(true);
    try {
      const submitData = new FormData();
      submitData.append('name', formData.name.trim());
      submitData.append('description', formData.description);
      submitData.append('categoryId', formData.categoryId);
      submitData.append('categoryName', formData.categoryName);
      submitData.append('menuSection', formData.menuSection);
      submitData.append('price', parseFloat(formData.price));
      submitData.append('preparationTime', parseInt(formData.preparationTime || '0', 10));
      submitData.append('isVeg', formData.isVeg ? 'true' : 'false');
      submitData.append('offerTag', formData.offerTag || '');

      if (formData.image && formData.image.uri) {
        const imageUri = formData.image.uri;
        const imageType = formData.image.type || 'image/jpeg';
        const imageName = imageUri.split('/').pop() || 'image.jpg';
        
        submitData.append('image', {
          uri: imageUri,
          type: imageType,
          name: imageName,
        });
      }

      if (itemId) {
        await api.put(`/menu/${itemId}`, submitData);
        Alert.alert('Success', 'Menu item updated!');
      } else {
        await api.post('/menu', submitData);
        Alert.alert('Success', 'Menu item created!');
      }
      navigation.goBack();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to save menu item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Basic Details</Text>
        <TextInput
          style={styles.input}
          placeholder="Item Name *"
          value={formData.name}
          onChangeText={(text) => setFormData({ ...formData, name: text })}
        />
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Description"
          value={formData.description}
          onChangeText={(text) => setFormData({ ...formData, description: text })}
          multiline
        />
          <Text style={styles.label}>Category *</Text>
          <TouchableOpacity
            style={styles.selector}
            onPress={() => setCategoryModalVisible(true)}
            disabled={categoriesLoading}
          >
            <Text style={[styles.selectorText, !formData.categoryName && styles.placeholderText]}>
              {formData.categoryName || 'Select category'}
            </Text>
            <Ionicons name="chevron-down" size={18} color={COLORS.gray500} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.addCategoryButton} onPress={() => setCategoryModalVisible(true)}>
            <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
            <Text style={styles.addCategoryText}>Add or manage categories</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Availability & Pricing</Text>
          <View style={styles.row}>
            <View style={styles.flexItem}>
              <Text style={styles.subLabel}>Price *</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                value={formData.price}
                onChangeText={(text) => setFormData({ ...formData, price: text })}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.spacer} />
            <View style={styles.flexItem}>
              <Text style={styles.subLabel}>Prep Time (mins)</Text>
              <TextInput
                style={styles.input}
                placeholder="15"
                value={formData.preparationTime}
                onChangeText={(text) => setFormData({ ...formData, preparationTime: text })}
                keyboardType="numeric"
              />
            </View>
          </View>
          <Text style={styles.subLabel}>Offer Tag</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Buy 1 Get 1"
            value={formData.offerTag}
            onChangeText={(text) => setFormData({ ...formData, offerTag: text })}
          />
          <Text style={styles.subLabel}>Menu Section</Text>
        <TextInput
          style={styles.input}
            placeholder="Recommended, Specials, etc."
          value={formData.menuSection}
          onChangeText={(text) => setFormData({ ...formData, menuSection: text })}
        />
        <View style={styles.switchRow}>
            <View>
          <Text style={styles.label}>Is Vegetarian?</Text>
              <Text style={styles.helperText}>Toggle for veg-friendly dishes</Text>
            </View>
          <Switch
            value={formData.isVeg}
            onValueChange={(value) => setFormData({ ...formData, isVeg: value })}
              trackColor={{ false: COLORS.gray300, true: COLORS.primary }}
            thumbColor="#fff"
          />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Media</Text>
        <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
            <Ionicons name="image-outline" size={22} color={COLORS.primary} />
          <Text style={styles.imageButtonText}>
            {formData.image ? 'Change Image' : 'Select Image'}
          </Text>
        </TouchableOpacity>
        {formData.image && (
          <View style={styles.imagePreview}>
            <SafeImage
              source={typeof formData.image === 'string' ? formData.image : formData.image.uri}
              style={styles.previewImage}
                placeholder={<Ionicons name="image-outline" size={50} color={COLORS.gray300} />}
            />
          </View>
        )}
        </View>

        <TouchableOpacity
          style={[styles.submitButton, loading && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>{itemId ? 'Update Item' : 'Create Item'}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={categoryModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Category</Text>
              <TouchableOpacity onPress={() => setCategoryModalVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray600} />
              </TouchableOpacity>
            </View>
            {categoriesLoading ? (
              <View style={styles.modalLoader}>
                <ActivityIndicator color={COLORS.primary} />
      </View>
            ) : (
              <ScrollView style={styles.modalList}>
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category._id}
                    style={styles.modalItem}
                    onPress={() => handleCategorySelect(category)}
                  >
                    <Text style={styles.modalItemText}>{category.name}</Text>
                    {formData.categoryId === category._id && (
                      <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                    )}
                  </TouchableOpacity>
                ))}
                {!categories.length && (
                  <Text style={styles.emptyStateText}>No categories yet. Create one below.</Text>
                )}
    </ScrollView>
            )}
            <View style={styles.modalDivider} />
            <Text style={styles.modalSubtitle}>Add new category</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Desserts"
              value={newCategoryName}
              onChangeText={setNewCategoryName}
            />
            <TouchableOpacity
              style={[styles.secondaryButton, creatingCategory && styles.buttonDisabled]}
              onPress={handleCreateCategory}
              disabled={creatingCategory}
            >
              {creatingCategory ? (
                <ActivityIndicator color={COLORS.primary} />
              ) : (
                <Text style={styles.secondaryButtonText}>Save Category</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.gray100,
  },
  content: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    ...SHADOWS.soft,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: SPACING.md,
  },
  input: {
    backgroundColor: COLORS.gray50,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    fontSize: 15,
    color: COLORS.gray900,
    marginBottom: SPACING.md,
  },
  textArea: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray800,
    marginBottom: SPACING.sm,
  },
  subLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray700,
    marginBottom: SPACING.xs,
  },
  selector: {
    backgroundColor: COLORS.gray50,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorText: {
    fontSize: 15,
    color: COLORS.gray900,
  },
  placeholderText: {
    color: COLORS.gray500,
  },
  addCategoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  addCategoryText: {
    marginLeft: SPACING.xs,
    color: COLORS.primary,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    marginBottom: SPACING.md,
  },
  flexItem: {
    flex: 1,
  },
  spacer: {
    width: SPACING.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
  },
  helperText: {
    color: COLORS.gray500,
    fontSize: 13,
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    marginBottom: SPACING.md,
  },
  imageButtonText: {
    marginLeft: SPACING.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  imagePreview: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  previewImage: {
    width: '100%',
    height: 220,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.xl,
    ...SHADOWS.soft,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  modalList: {
    maxHeight: 280,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.gray200,
  },
  modalItemText: {
    fontSize: 16,
    color: COLORS.gray800,
  },
  emptyStateText: {
    textAlign: 'center',
    color: COLORS.gray500,
    paddingVertical: SPACING.lg,
  },
  modalDivider: {
    height: 1,
    backgroundColor: COLORS.gray200,
    marginVertical: SPACING.md,
  },
  modalSubtitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray800,
    marginBottom: SPACING.sm,
  },
  secondaryButton: {
    borderRadius: RADIUS.md,
    borderColor: COLORS.primary,
    borderWidth: 1,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontWeight: '600',
    fontSize: 15,
  },
  modalLoader: {
    paddingVertical: SPACING.xl,
    alignItems: 'center',
  },
});

export default AddEditMenuItemScreen;
