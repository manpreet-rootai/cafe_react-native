import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { logout, getMe } from '../../redux/slices/authSlice';
import { Ionicons } from '@expo/vector-icons';
import SafeImage from '../../components/SafeImage';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../config/api';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';

const ProfileScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);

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

  const driverRatingValue =
    user?.deliveryInfo?.rating !== undefined && user?.deliveryInfo?.rating !== null
      ? Number(user.deliveryInfo.rating).toFixed(1)
      : '0.0';
  const deliveryRating =
    user?.role === 'delivery_partner' ? `${driverRatingValue}★` : `${user?.rating ?? '4.6'}★`;

  const quickStats = [
    {
      id: 'coupons',
      label: 'Your coupons',
      value: '2',
      icon: 'pricetag-outline',
    },
    {
      id: 'rating',
      label: user?.role === 'delivery_partner' ? 'Delivery rating' : 'Your rating',
      value: deliveryRating,
      icon: 'star',
    },
  ];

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
        <View style={styles.avatar}>
            {user?.profilePicture ? (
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

      <View style={styles.statsRow}>
        {quickStats.map((stat) => (
          <StatsCard key={stat.id} icon={stat.icon} label={stat.label} value={stat.value} />
        ))}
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
        {addressesLoading ? (
          <View style={styles.addressPlaceholder}>
            <ActivityIndicator size="small" color="#14A800" />
            <Text style={styles.addressPlaceholderText}>Loading saved addresses...</Text>
          </View>
        ) : savedAddresses.length ? (
          savedAddresses.map((address) => (
            <AddressCard
              key={address._id}
              label={address.label}
              address={address.fullAddress}
              isDefault={address.isDefault}
            />
          ))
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

const AddressCard = ({ label, address, isDefault }) => (
  <View style={styles.addressCard}>
    <View style={styles.addressHeader}>
      <View style={styles.addressLabelRow}>
      <Ionicons name="home-outline" size={18} color={COLORS.primary} />
        <Text style={styles.addressLabel}>{label || 'Saved address'}</Text>
        {isDefault && <Text style={styles.addressTag}>Default</Text>}
      </View>
    </View>
    <Text style={styles.addressDetails} numberOfLines={3}>
      {address || 'Address details not available'}
    </Text>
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
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.gray200,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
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
    overflow: 'hidden',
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
  addressCard: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.gray300,
    backgroundColor: COLORS.white,
  },
  addressHeader: {
    marginBottom: 6,
  },
  addressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addressLabel: {
    color: COLORS.gray900,
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  addressTag: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    backgroundColor: 'rgba(20,168,0,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  addressDetails: {
    color: COLORS.gray700,
    fontSize: 13,
    lineHeight: 18,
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

