import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  ActionSheetIOS,
  Modal,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { logout, getMe, setCredentials } from '../../redux/slices/authSlice';
import { Ionicons } from '@expo/vector-icons';
import SafeImage from '../../components/SafeImage';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../config/api';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';
import * as ImagePicker from 'expo-image-picker';

const ProfileScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { user, token } = useSelector((state) => state.auth);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [addressPendingDelete, setAddressPendingDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadSavedAddresses = useCallback(async () => {
    if (!user?._id) {
      setSavedAddresses([]);
      return;
    }
    try {
      setAddressesLoading(true);
      const response = await api.get('/address/get-addresses');
      setSavedAddresses(response.data?.data || []);
    } catch (error) {
      console.warn('Failed to load saved addresses', error);
      setSavedAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  }, [user?._id]);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        dispatch(getMe());
      }
      loadSavedAddresses();
    }, [dispatch, loadSavedAddresses, user?.role])
  );

  const handleLogout = () => {
    dispatch(logout());
  };

  const handleAddAddress = () => {
    navigation.navigate('LocationSelection', {
      selectionMode: 'manage',
      returnTo: 'Profile',
    });
  };

  const handleEditAddress = (address) => {
    if (!address?._id) return;
    navigation.navigate('EditAddress', { addressId: address._id });
  };

  const handleDeleteAddress = (address) => {
    if (!address?._id) return;
    setAddressPendingDelete(address);
  };

  const handleConfirmDeleteAddress = async () => {
    if (!addressPendingDelete?._id) return;
    try {
      setDeleteLoading(true);
      await api.delete(`/address/delete-address/${addressPendingDelete._id}`);
      setAddressPendingDelete(null);
      loadSavedAddresses();
    } catch (error) {
      console.warn('Delete address failed', error);
      Alert.alert('Error', 'Unable to remove address. Please try again.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const closeDeleteModal = () => {
    if (deleteLoading) return;
    setAddressPendingDelete(null);
  };

  // Request camera permissions
  const requestCameraPermission = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Denied',
        'Camera permission is required to take photos. Please enable it in your device settings.',
        [{ text: 'OK' }]
      );
      return false;
    }
    return true;
  };

  // Request media library permissions
  const requestMediaLibraryPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Denied',
        'Gallery permission is required to select photos. Please enable it in your device settings.',
        [{ text: 'OK' }]
      );
      return false;
    }
    return true;
  };

  // Open camera to capture photo
  const openCamera = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    try {
      // Use MediaType if available, otherwise fallback to MediaTypeOptions or string
      const mediaType = ImagePicker.MediaType?.Images || ImagePicker.MediaTypeOptions?.Images || 'images';
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: mediaType,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPreviewImage(result.assets[0]);
        await uploadProfilePhoto(result.assets[0]);
      }
    } catch (error) {
      console.error('Error opening camera:', error);
      Alert.alert('Error', 'Failed to open camera. Please try again.');
    }
  };

  // Open gallery to pick photo
  const openGallery = async () => {
    const hasPermission = await requestMediaLibraryPermission();
    if (!hasPermission) return;

    try {
      // Use MediaType if available, otherwise fallback to MediaTypeOptions or string
      const mediaType = ImagePicker.MediaType?.Images || ImagePicker.MediaTypeOptions?.Images || 'images';
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mediaType,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPreviewImage(result.assets[0]);
        await uploadProfilePhoto(result.assets[0]);
      }
    } catch (error) {
      console.error('Error opening gallery:', error);
      Alert.alert('Error', 'Failed to open gallery. Please try again.');
    }
  };

  // Show action sheet to choose camera or gallery
  const showImagePickerOptions = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Take Photo', 'Choose from Gallery'],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            openCamera();
          } else if (buttonIndex === 2) {
            openGallery();
          }
        }
      );
    } else {
      Alert.alert(
        'Select Photo',
        'Choose an option',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Take Photo', onPress: openCamera },
          { text: 'Choose from Gallery', onPress: openGallery },
        ],
        { cancelable: true }
      );
    }
  };

  // Reusable upload function
  const uploadProfilePhoto = async (imageAsset) => {
    if (!imageAsset || !imageAsset.uri) {
      Alert.alert('Error', 'Invalid image selected');
      return;
    }

    setUploadingPhoto(true);
    try {
      // Fix Android file URI handling
      let imageUri = imageAsset.uri;
      if (Platform.OS === 'android') {
        // For Android, handle file:// and content:// URIs properly
        if (imageUri.startsWith('file://')) {
          imageUri = imageUri.replace('file://', '');
        }
        // Keep content:// URIs as is for Android
      } else {
        // For iOS, remove file:// prefix if present
        if (imageUri.startsWith('file://')) {
          imageUri = imageUri.replace('file://', '');
        }
      }

      const formData = new FormData();
      const fileName = imageUri.split('/').pop() || `profile_${Date.now()}.jpg`;
      const fileType = imageAsset.type || imageAsset.mimeType || 'image/jpeg';
      
      formData.append('profile_image', {
        uri: imageUri,
        type: fileType,
        name: fileName,
      });

      const response = await api.post('/user/upload-profile-photo', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        // Update Redux store with new profile picture
        dispatch(
          setCredentials({
            token: token,
            user: {
              ...user,
              profilePicture: response.data.data?.profilePicture || response.data.profilePicture,
            },
          })
        );

        // Refresh user data to get latest from server
        await dispatch(getMe());

        setPreviewImage(null);
        Alert.alert('Success', 'Profile photo updated successfully!');
      } else {
        throw new Error(response.data.message || 'Upload failed');
      }
    } catch (error) {
      console.error('Error uploading profile photo:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Failed to upload profile photo. Please try again.';
      Alert.alert('Upload Failed', errorMessage);
      setPreviewImage(null);
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Removed quickStats - coupons and rating removed as requested

  const foodOrders = [
    { id: 'orders', label: 'Your orders', icon: 'receipt-outline', route: 'Orders' },
    { id: 'address', label: 'Address book', icon: 'home-outline', route: 'LocationSelection' },
  ];

  const paymentSettings = [{ id: 'payment', label: 'Payment settings', icon: 'card-outline' }];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.hero}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.heroCard}>
        <TouchableOpacity
            style={styles.avatarContainer}
            onPress={showImagePickerOptions}
            disabled={uploadingPhoto}
            activeOpacity={0.8}
          >
            <View style={styles.avatar}>
              {uploadingPhoto ? (
                <View style={styles.avatarLoading}>
                  <ActivityIndicator size="small" color="#fff" />
                </View>
              ) : previewImage ? (
                <SafeImage
                  source={{ uri: previewImage.uri }}
                  style={styles.avatarImage}
                  placeholder={
                    <Text style={styles.avatarInitial}>
                      {user?.name?.charAt(0)?.toUpperCase() ?? 'S'}
                    </Text>
                  }
                />
              ) : user?.profilePicture ? (
                <SafeImage
                  source={user.profilePicture}
                  style={styles.avatarImage}
                  placeholder={
                    <Text style={styles.avatarInitial}>
                      {user?.name?.charAt(0)?.toUpperCase() ?? 'S'}
                    </Text>
                  }
                />
              ) : (
                <Text style={styles.avatarInitial}>
                  {user?.name?.charAt(0)?.toUpperCase() ?? 'S'}
                </Text>
              )}
            </View>
            <View style={styles.avatarEditBadge}>
              <Ionicons name="camera" size={14} color="#fff" />
            </View>
          </TouchableOpacity>
          <View style={styles.heroInfo}>
            <Text style={styles.heroName}>{user?.name ?? 'Guest User'}</Text>
            <Text style={styles.heroEmail}>{user?.email ?? 'user@example.com'}</Text>
            {user?.phone && (
              <Text style={styles.heroPhone}>{user.phone}</Text>
            )}
            {user?.location && (
              <View style={styles.heroLocation}>
                <Ionicons name="location-outline" size={12} color="rgba(255,255,255,0.7)" />
                <Text style={styles.heroLocationText} numberOfLines={1}>
                  {user.location}
                </Text>
        </View>
            )}
            <TouchableOpacity style={styles.viewActivity}>
              <Text style={styles.viewActivityText}>View activity</Text>
              <Ionicons name="chevron-forward" size={16} color="#fff" />
            </TouchableOpacity>
      </View>
        </View>

      </View>

      <Section title="Account">
        <ProfileRow
          icon="person-circle-outline"
          label="Update profile"
          onPress={() => navigation.navigate('UpdateProfile')}
        />
      </Section>

      <Section title="Food Orders">
        {foodOrders.map((item) => (
          <ProfileRow
            key={item.id}
            icon={item.icon}
            label={item.label}
            onPress={() => item.route && navigation.navigate(item.route)}
          />
        ))}
      </Section>

      <Section title="Saved Addresses">
        <TouchableOpacity
          style={styles.addAddressButton}
          onPress={handleAddAddress}
          activeOpacity={0.85}
        >
          <View style={styles.addAddressIcon}>
            <Ionicons name="add" size={18} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.addAddressTitle}>Add new address</Text>
            <Text style={styles.addAddressSubtitle}>Save home, office or favourite spots</Text>
          </View>
        </TouchableOpacity>

        {addressesLoading ? (
          <View style={styles.addressPlaceholder}>
            <ActivityIndicator size="small" color="#14A800" />
            <Text style={styles.addressPlaceholderText}>Loading saved addresses...</Text>
          </View>
        ) : savedAddresses.length ? (
          <View style={styles.addressList}>
            {savedAddresses.map((address) => (
              <AddressCard
                key={address._id}
                label={address.label}
                address={address.fullAddress}
                isDefault={address.isDefault}
                onEdit={() => handleEditAddress(address)}
                onDelete={() => handleDeleteAddress(address)}
              />
            ))}
          </View>
        ) : (
          <View style={styles.addressPlaceholder}>
            <Ionicons name="home-outline" size={20} color="#94A3B8" />
            <Text style={styles.addressPlaceholderText}>
              No saved addresses yet. Add one from the Address Book.
            </Text>
          </View>
        )}
      </Section>

      <Section title="Payment Settings">
        {paymentSettings.map((item) => (
          <ProfileRow
            key={item.id}
            icon={item.icon}
            label={item.label}
            onPress={() => item.route && navigation.navigate(item.route)}
          />
        ))}
      </Section>

      <Section title="Support">
        <ProfileRow icon="help-circle-outline" label="Online ordering help" />
        <ProfileRow icon="alert-circle-outline" label="Report a safety emergency" />
        <ProfileRow icon="information-circle-outline" label="Frequently asked questions" />
      </Section>

      <Modal
        visible={!!addressPendingDelete}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteModal}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Delete address?</Text>
            <Text style={styles.confirmMessage}>
              {addressPendingDelete?.label || 'Saved address'} will be removed from your quick list.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmButtonGhost]}
                onPress={closeDeleteModal}
                disabled={deleteLoading}
              >
                <Text style={styles.confirmButtonGhostText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmButtonDanger]}
                onPress={handleConfirmDeleteAddress}
                disabled={deleteLoading}
              >
                <Text style={styles.confirmButtonDangerText}>
                  {deleteLoading ? 'Deleting...' : 'Delete'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={styleslogout.button} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color="#fff" />
        <Text style={styleslogout.text}>Log out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const Section = ({ title, children }) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.sectionContent}>{children}</View>
  </View>
);

const StatsCard = ({ icon, label, value }) => (
  <View style={styles.statCard}>
    <View style={styles.statIcon}>
      <Ionicons name={icon} size={18} color={COLORS.primary} />
    </View>
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={styles.statValue}>{value}</Text>
  </View>
);

const ProfileRow = ({ icon, label, onPress }) => (
  <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.85}>
    <View style={styles.rowIcon}>
      <Ionicons name={icon} size={20} color={COLORS.primary} />
    </View>
    <Text style={styles.rowLabel}>{label}</Text>
    <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
  </TouchableOpacity>
);

const AddressCard = ({ label, address, isDefault, onEdit, onDelete }) => (
  <View style={styles.addressCard}>
    <View style={styles.addressTopRow}>
      <View style={styles.addressIcon}>
        <Ionicons name="home" size={20} color={COLORS.primary} />
      </View>
      <View style={styles.addressInfo}>
        <Text style={styles.addressLabel}>{label || 'Saved address'}</Text>
        <Text style={styles.addressDetails} numberOfLines={2}>
          {address || 'Address details not available'}
        </Text>
      </View>
      {isDefault && (
        <View style={styles.addressTag}>
          <Text style={styles.addressTagText}>Default</Text>
        </View>
      )}
    </View>
    <View style={styles.addressDivider} />
    <View style={styles.addressActionRow}>
      <TouchableOpacity style={styles.addressActionButton} onPress={onEdit}>
        <Ionicons name="create-outline" size={16} color="#0F172A" />
        <Text style={styles.addressActionText}>Edit</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.addressActionButton, styles.addressDeleteButton]}
        onPress={onDelete}
      >
        <Ionicons name="trash-outline" size={16} color="#DC2626" />
        <Text style={[styles.addressActionText, styles.addressDeleteText]}>Delete</Text>
      </TouchableOpacity>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.gray200,
    marginTop: 30,
  },
  hero: {
    backgroundColor: COLORS.primary,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xl + 24,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  backButton: {
    position: 'absolute',
    top: 52,
    left: SPACING.md,
    zIndex: 2,
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroCard: {
    marginTop: SPACING.lg,
    marginHorizontal: SPACING.lg,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    ...SHADOWS.soft,
  },
  avatarContainer: {
    position: 'relative',
    width: 72,
    height: 72,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.gray200,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarLoading: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  avatarInitial: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: '700',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  heroInfo: {
    flex: 1,
    gap: 4,
  },
  heroName: {
    color: COLORS.gray900,
    fontSize: 20,
    fontWeight: '700',
  },
  heroEmail: {
    color: COLORS.gray600,
    fontSize: 14,
  },
  heroPhone: {
    color: COLORS.gray600,
    fontSize: 13,
  },
  heroLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroLocationText: {
    color: COLORS.gray500,
    fontSize: 12,
    flex: 1,
  },
  viewActivity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.xs,
  },
  viewActivityText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  statsRow: {
    marginTop: 40,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    gap: SPACING.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    ...SHADOWS.soft,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(20,168,0,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statLabel: {
    color: COLORS.gray600,
    fontSize: 12,
    fontWeight: '600',
  },
  statValue: {
    color: COLORS.gray900,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  section: {
    marginTop: SPACING.lg,
    marginHorizontal: SPACING.lg,
  },
  sectionTitle: {
    color: COLORS.gray900,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: SPACING.sm,
  },
  sectionContent: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    overflow: 'visible',
  },
  addAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(20,168,0,0.05)',
    marginTop: SPACING.lg,
  },
  addAddressIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E7F8ED',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addAddressTitle: {
    color: COLORS.gray900,
    fontSize: 15,
    fontWeight: '700',
  },
  addAddressSubtitle: {
    color: COLORS.gray600,
    fontSize: 12,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.gray300,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(20,168,0,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  rowLabel: {
    flex: 1,
    color: COLORS.gray900,
    fontSize: 15,
    fontWeight: '600',
  },
  addressPlaceholder: {
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  addressPlaceholderText: {
    color: COLORS.gray600,
    textAlign: 'center',
    fontSize: 13,
  },
  addressList: {
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  addressCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(20,168,0,0.12)',
    ...SHADOWS.soft,
  },
  addressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  addressIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(20,168,0,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addressInfo: {
    flex: 1,
  },
  addressLabel: {
    color: COLORS.gray900,
    fontSize: 16,
    fontWeight: '700',
  },
  addressDetails: {
    color: COLORS.gray600,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 2,
  },
  addressTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(20,168,0,0.15)',
  },
  addressTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  addressDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.gray200,
    marginVertical: SPACING.md,
  },
  addressActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  addressActionButton: {
    flex: 1,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    paddingVertical: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addressActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  addressDeleteButton: {
    borderColor: 'rgba(220,38,38,0.2)',
    backgroundColor: 'rgba(248,113,113,0.08)',
  },
  addressDeleteText: {
    color: '#DC2626',
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  confirmCard: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    ...SHADOWS.soft,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  confirmMessage: {
    fontSize: 14,
    color: COLORS.gray600,
    marginTop: 8,
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  confirmButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonGhost: {
    borderWidth: 1,
    borderColor: COLORS.gray200,
    backgroundColor: COLORS.white,
  },
  confirmButtonDanger: {
    backgroundColor: '#F43F5E',
  },
  confirmButtonGhostText: {
    color: COLORS.gray900,
    fontWeight: '600',
  },
  confirmButtonDangerText: {
    color: COLORS.white,
    fontWeight: '700',
  },
  logoutWrapper: {
    marginTop: SPACING.lg,
    marginHorizontal: SPACING.lg,
  },
});

const styleslogout = StyleSheet.create({
  button: {
    marginTop: SPACING.lg,
    marginHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.lg,
    ...SHADOWS.soft,
  },
  text: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
});

export default ProfileScreen;

