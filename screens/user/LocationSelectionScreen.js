import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  Animated,
  Dimensions,
  ScrollView,
  FlatList,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import api from '../../config/api';
import { searchLocations, shapeLocationForStore } from '../../services/locationSearch';
import { persistSelectedAddress } from '../../redux/slices/locationSlice';
import { getMe } from '../../redux/slices/authSlice';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const LocationSelectionScreen = ({ route }) => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { user, initialized } = useSelector((state) => state.auth);
  const { selectionMode = 'manage', returnTo } = route?.params || {};
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [addressData, setAddressData] = useState(null);
  const [savedAddressId, setSavedAddressId] = useState(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const sheetAnim = useState(new Animated.Value(SCREEN_HEIGHT))[0];
  const searchAbort = useRef(null);

  // Fetch current location and reverse geocode
  const fetchCurrentLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required to use this feature.');
        setLocationLoading(false);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High, // Use High accuracy for better results
      });
      const { latitude, longitude } = position.coords;

      // Use Expo's built-in reverse geocoding (more accurate)
      try {
        const geocodeResults = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });

        if (geocodeResults && geocodeResults.length > 0) {
          const geo = geocodeResults[0];
          
          if (__DEV__) {
            console.log('📍 Geocoding result:', JSON.stringify(geo, null, 2));
            console.log('📍 Coordinates:', { latitude, longitude });
          }
          
          // Build formatted address - prioritize most specific to least specific
          const addressParts = [];
          
          // Street address (most specific)
          if (geo.streetNumber && geo.street) {
            addressParts.push(`${geo.streetNumber} ${geo.street}`);
          } else if (geo.street) {
            addressParts.push(geo.street);
          } else if (geo.streetNumber) {
            addressParts.push(geo.streetNumber);
          }
          
          // Area/Locality
          if (geo.district) {
            addressParts.push(geo.district);
          } else if (geo.subregion) {
            addressParts.push(geo.subregion);
          }
          
          // City/Region
          if (geo.city) {
            addressParts.push(geo.city);
          } else if (geo.region && !geo.city) {
            addressParts.push(geo.region);
          }
          
          // State (if different from city)
          if (geo.region && geo.region !== geo.city) {
            addressParts.push(geo.region);
          }
          
          // Postal code
          if (geo.postalCode) {
            addressParts.push(geo.postalCode);
          }
          
          // Country
          if (geo.country) {
            addressParts.push(geo.country);
          }

          const fullAddress = addressParts.length > 0
            ? addressParts.join(', ')
            : geo.name || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

          const addressDataFormatted = {
            fullAddress,
            area: geo.district || geo.subregion || geo.locality || '',
            apartmentName: geo.streetNumber || '',
            landmark: geo.name || '',
            city: geo.city || '',
            state: geo.region || '',
            pincode: geo.postalCode || '',
            country: geo.country || 'India',
            latitude,
            longitude,
            formattedAddress: fullAddress,
          };

          if (__DEV__) {
            console.log('📍 Formatted address:', addressDataFormatted);
          }

          setCurrentLocation({ latitude, longitude });
          setAddressData(addressDataFormatted);
        } else {
          // Fallback: use backend API if Expo geocoding fails
          try {
            const response = await api.get('/address/get-current-location', {
              params: { lat: latitude, lng: longitude },
            });

            if (response.data?.success) {
              const data = response.data.data;
              setCurrentLocation({ latitude, longitude });
              setAddressData(data);
            } else {
              throw new Error('Failed to get address');
            }
          } catch (apiError) {
            console.error('Backend geocode error:', apiError);
            // Final fallback to coordinates
            setCurrentLocation({ latitude, longitude });
            setAddressData({
              fullAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
              latitude,
              longitude,
              formattedAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
            });
          }
        }
      } catch (geocodeError) {
        console.error('Reverse geocode error:', geocodeError);
        // Try backend API as fallback
        try {
          const response = await api.get('/address/get-current-location', {
            params: { lat: latitude, lng: longitude },
          });

          if (response.data?.success) {
            const data = response.data.data;
            setCurrentLocation({ latitude, longitude });
            setAddressData(data);
          } else {
            throw new Error('Failed to get address');
          }
        } catch (apiError) {
          console.error('Backend geocode error:', apiError);
          // Final fallback
          setCurrentLocation({ latitude, longitude });
          setAddressData({
            fullAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
            latitude,
            longitude,
            formattedAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
          });
        }
      }
    } catch (error) {
      console.error('Location error:', error);
      Alert.alert('Error', 'Failed to get your current location. Please try again.');
    } finally {
      setLocationLoading(false);
    }
  }, []);

  // Check if address is already saved
  const checkSavedAddress = useCallback(async () => {
    if (!addressData) return;

    try {
      const response = await api.get('/address/get-addresses');
      if (response.data?.success) {
        const addresses = response.data.data || [];
        // Check if current location matches any saved address (within 100m)
        const matching = addresses.find((addr) => {
          const latDiff = Math.abs(addr.latitude - addressData.latitude);
          const lngDiff = Math.abs(addr.longitude - addressData.longitude);
          // Rough check: ~0.001 degrees ≈ 100m
          return latDiff < 0.001 && lngDiff < 0.001;
        });
        if (matching) {
          setSavedAddressId(matching._id);
        }
      }
    } catch (error) {
      console.warn('Failed to check saved addresses:', error);
    }
  }, [addressData]);

  useEffect(() => {
    fetchCurrentLocation();
  }, [fetchCurrentLocation]);

  useEffect(() => {
    if (addressData) {
      checkSavedAddress();
    }
  }, [addressData, checkSavedAddress]);

  useEffect(() => {
    if (!searchQuery || searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    setSearching(true);
    const debounce = setTimeout(async () => {
      try {
        const results = await searchLocations(searchQuery.trim());
        setSuggestions((results || []).filter(Boolean));
      } catch (error) {
        console.warn('Location search failed', error);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(debounce);
  }, [searchQuery]);
  const handleLocationConfirm = () => {
    openSheet();
  };

  const handleSuggestionPress = (item) => {
    const shaped = shapeLocationForStore(item);
    if (!shaped) return;

    setCurrentLocation({
      latitude: shaped.latitude,
      longitude: shaped.longitude,
    });
    setAddressData({
      fullAddress: shaped.fullAddress,
      area: shaped.area,
      apartmentName: '',
      landmark: shaped.landmark || '',
      city: shaped.city || '',
      state: shaped.state || '',
      pincode: shaped.pincode || '',
      country: shaped.country || 'India',
      latitude: shaped.latitude,
      longitude: shaped.longitude,
      formattedAddress: shaped.fullAddress,
    });
    setSavedAddressId(null);
    setSearchQuery(shaped.fullAddress || shaped.displayName || '');
    handleLocationConfirm();
  };

  const handleUseLocation = async () => {
    if (!addressData || selectionMode !== 'picker' || !returnTo) return;
    
    const shaped = shapeLocationForStore({
      ...addressData,
      displayName: addressData.fullAddress || addressData.formattedAddress,
    });

    // Always save address first (if not already saved) before navigating
    try {
      if (!savedAddressId) {
        // Wait for address to be saved before navigating
        await persistAddress({ silent: true });
      }
      
      // Persist to location slice for app reload persistence
      dispatch(persistSelectedAddress(shaped));

      // Navigate only after address is saved
      navigation.navigate({
        name: returnTo,
        params: { selectedLocation: shaped },
        merge: true,
      });
      closeSheet();
      navigation.goBack();
    } catch (error) {
      console.error('Error saving address before navigation:', error);
      // Even if save fails, navigate with the location data
      // User can still proceed, but address won't be persisted
      dispatch(persistSelectedAddress(shaped));
      navigation.navigate({
        name: returnTo,
        params: { selectedLocation: shaped },
        merge: true,
      });
      closeSheet();
      navigation.goBack();
    }
  };

  const renderSuggestion = ({ item }) => (
    <TouchableOpacity style={styles.suggestionItem} onPress={() => handleSuggestionPress(item)}>
      <View style={styles.suggestionIcon}>
        <Ionicons name="location-outline" size={18} color="#14A800" />
      </View>
      <View style={styles.suggestionTextWrapper}>
        <Text style={styles.suggestionTitle}>{item.fullAddress || item.displayName}</Text>
        {item.city || item.state ? (
          <Text style={styles.suggestionSubtitle}>
            {[item.city, item.state].filter(Boolean).join(', ')}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );

  // Open bottom sheet
  const openSheet = () => {
    setSheetVisible(true);
    Animated.spring(sheetAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 50,
      friction: 7,
    }).start();
  };

  // Close bottom sheet
  const closeSheet = () => {
    Animated.timing(sheetAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setSheetVisible(false);
      setEditMode(false);
    });
  };

  const persistAddress = async ({ silent } = {}) => {
    if (!addressData) {
      throw new Error('No address data to save');
    }

    setLoading(true);
    try {
      const response = await api.post('/address/save-address', {
        label: 'Home',
        fullAddress: addressData.fullAddress,
        area: addressData.area || searchQuery || '',
        apartmentName: addressData.apartmentName || '',
        landmark: addressData.landmark || '',
        city: addressData.city || '',
        state: addressData.state || '',
        pincode: addressData.pincode || '',
        country: addressData.country || 'India',
        latitude: addressData.latitude,
        longitude: addressData.longitude,
        isDefault: true,
      });

      if (response.data?.success) {
        const savedAddress = response.data.data;
        setSavedAddressId(savedAddress._id);
        
        // Update Redux user state with new address
        if (initialized && user?._id) {
          try {
            await dispatch(getMe()).unwrap();
          } catch (err) {
            console.warn('Failed to refresh user data:', err);
          }
        }

        // Persist to location slice for app reload persistence
        const locationForStore = {
          ...addressData,
          id: savedAddress._id,
          displayName: addressData.fullAddress || addressData.formattedAddress,
        };
        dispatch(persistSelectedAddress(locationForStore));

        if (!silent) {
          Alert.alert('Success', 'Address saved successfully!');
          closeSheet();
          navigation.goBack();
        }
        return savedAddress;
      }
      throw new Error('Failed to save address: Invalid response');
    } catch (error) {
      console.error('Save address error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to save address';
      if (!silent) {
        Alert.alert('Error', errorMessage);
      }
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Handle save address
  const handleSaveAddress = async () => {
    await persistAddress({ silent: false });
  };

  // Handle edit address
  const handleEditAddress = () => {
    setEditMode(true);
    // Navigate to edit screen or show edit form
    // For now, we'll show an alert and allow inline editing
    Alert.alert(
      'Edit Address',
      'Edit functionality will open address edit form',
      [
        { text: 'Cancel', onPress: closeSheet },
        {
          text: 'Continue',
          onPress: () => {
            closeSheet();
            // Navigate to edit screen with address data
            navigation.navigate('EditAddress', {
              addressId: savedAddressId,
              addressData,
            });
          },
        },
      ]
    );
  };

  // Handle delete address
  const handleDeleteAddress = () => {
    if (!savedAddressId) {
      Alert.alert('Error', 'No saved address to delete');
      return;
    }

    Alert.alert(
      'Delete Address',
      'Are you sure you want to delete this address?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const response = await api.delete(`/address/delete-address/${savedAddressId}`);
              if (response.data?.success) {
                setSavedAddressId(null);
                Alert.alert('Success', 'Address deleted successfully');
                closeSheet();
              }
            } catch (error) {
              console.error('Delete address error:', error);
              Alert.alert('Error', error.response?.data?.message || 'Failed to delete address');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  // Handle share (optional)
  const handleShare = async () => {
    if (!addressData) return;
    try {
      await Share.share({
        message: `${addressData.fullAddress || addressData.formattedAddress}\nhttps://maps.google.com/?q=${addressData.latitude},${addressData.longitude}`,
      });
    } catch (error) {
      console.warn('Share failed:', error);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Enter your area or apartment name</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={20} color="#94A3B8" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Try J P Nagar, Andheri West etc..."
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>
      <View style={styles.suggestionsContainer}>
        {searching ? (
          <View style={styles.suggestionLoading}>
            <ActivityIndicator size="small" color="#14A800" />
            <Text style={styles.loadingText}>Searching locations...</Text>
          </View>
        ) : (
          <FlatList
            data={suggestions}
            keyExtractor={(item, index) =>
              item?.id || `${item?.latitude || 'lat'}-${item?.longitude || 'lng'}-${index}`
            }
            renderItem={renderSuggestion}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              searchQuery.length >= 2 ? (
                <Text style={styles.emptySuggestionText}>No matches found</Text>
              ) : null
            }
          />
        )}
      </View>

      {/* Use Current Location Button */}
      <TouchableOpacity
        style={styles.currentLocationButton}
        onPress={fetchCurrentLocation}
        disabled={locationLoading}
      >
        <Ionicons name="location" size={20} color="#14A800" />
        <Text style={styles.currentLocationText}>Use my current location</Text>
        <Ionicons name="chevron-forward" size={20} color="#14A3B8" />
      </TouchableOpacity>

      {/* Current Location Display */}
      {locationLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#14A800" />
          <Text style={styles.loadingText}>Fetching your location...</Text>
        </View>
      ) : addressData ? (
        <TouchableOpacity style={styles.addressCard} onPress={openSheet} activeOpacity={0.7}>
          <View style={styles.addressHeader}>
            <Ionicons name="location" size={20} color="#14A800" />
            <View style={styles.addressInfo}>
              <Text style={styles.addressLabel}>Current Location</Text>
              <Text style={styles.addressText} numberOfLines={3}>
                {addressData.formattedAddress || addressData.fullAddress || 'Address not available'}
              </Text>
              {addressData.city && (
                <Text style={styles.addressSubtext} numberOfLines={1}>
                  {[addressData.city, addressData.state, addressData.pincode].filter(Boolean).join(', ')}
                </Text>
              )}
            </View>
            <Ionicons name="chevron-forward" size={20} color="#64748B" />
          </View>
        </TouchableOpacity>
      ) : (
        <View style={styles.emptyState}>
          <Ionicons name="location-outline" size={60} color="#CBD5E0" />
          <Text style={styles.emptyText}>Tap "Use my current location" to get started</Text>
        </View>
      )}

      {/* Bottom Sheet */}
      <Modal
        visible={sheetVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={closeSheet}
      >
        <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={closeSheet}>
          <Animated.View
            style={[
              styles.bottomSheet,
              {
                transform: [{ translateY: sheetAnim }],
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {savedAddressId ? 'Current Location' : 'Save Location'}
              </Text>
              <TouchableOpacity onPress={closeSheet}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {selectionMode === 'picker' && (
              <TouchableOpacity
                style={styles.sheetPrimaryButton}
                onPress={handleUseLocation}
              >
                <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                <Text style={styles.sheetPrimaryButtonText}>Deliver to this location</Text>
              </TouchableOpacity>
            )}

            {addressData && (
              <View style={styles.sheetAddress}>
                <Text style={styles.sheetAddressText} numberOfLines={2}>
                  {addressData.fullAddress || addressData.formattedAddress}
                </Text>
              </View>
            )}

            <View style={styles.sheetActions}>
              {savedAddressId ? (
                <>
                  <TouchableOpacity
                    style={styles.sheetActionButton}
                    onPress={handleEditAddress}
                    disabled={loading}
                  >
                    <Ionicons name="pencil-outline" size={20} color="#0F172A" />
                    <Text style={styles.sheetActionText}>Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.sheetActionButton}
                    onPress={handleShare}
                    disabled={loading}
                  >
                    <Ionicons name="share-outline" size={20} color="#0F172A" />
                    <Text style={styles.sheetActionText}>Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.sheetActionButton, styles.deleteButton]}
                    onPress={handleDeleteAddress}
                    disabled={loading}
                  >
                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    <Text style={[styles.sheetActionText, styles.deleteText]}>Delete</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={[styles.sheetActionButton, styles.saveButton]}
                  onPress={handleSaveAddress}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                      <Text style={[styles.sheetActionText, styles.saveButtonText]}>Save Address</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    textAlign: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#0F172A',
  },
  suggestionsContainer: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
  },
  suggestionItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  suggestionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0FFF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  suggestionTextWrapper: {
    flex: 1,
  },
  suggestionTitle: {
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '600',
  },
  suggestionSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  suggestionLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 12,
  },
  emptySuggestionText: {
    paddingVertical: 12,
    color: '#94A3B8',
    textAlign: 'center',
  },
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  currentLocationText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#14A800',
    marginLeft: 12,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
  },
  addressCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addressHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  addressInfo: {
    flex: 1,
    marginLeft: 12,
  },
  addressLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 4,
  },
  addressText: {
    fontSize: 14,
    color: '#0F172A',
    lineHeight: 20,
    fontWeight: '500',
  },
  addressSubtext: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  moreButton: {
    padding: 4,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: '#94A3B8',
    textAlign: 'center',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
    maxHeight: SCREEN_HEIGHT * 0.5,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#CBD5E0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetAddress: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 20,
  },
  sheetAddressText: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
  },
  sheetActions: {
    gap: 12,
  },
  sheetPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#14A800',
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 12,
  },
  sheetPrimaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  sheetActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  saveButton: {
    backgroundColor: '#14A800',
    borderColor: '#14A800',
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  deleteButton: {
    borderColor: '#FEE2E2',
    backgroundColor: '#FEF2F2',
  },
  deleteText: {
    color: '#EF4444',
    fontWeight: '700',
  },
  sheetActionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
});

export default LocationSelectionScreen;

