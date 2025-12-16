import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import SafeImage from '../../components/SafeImage';
import { CustomModal, ActionButton } from '../../components/Modal';

const ROLE_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'customer', label: 'Users' },
  { key: 'vendor', label: 'Vendors' },
  { key: 'delivery_partner', label: 'Delivery Partners' },
];

const roleLabel = (role) => {
  if (role === 'customer') return 'User';
  if (role === 'delivery_partner') return 'Delivery Partner';
  return role.charAt(0).toUpperCase() + role.slice(1);
};

const UserManagementScreen = () => {
  const navigation = useNavigation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState('all');
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [fullDetailsModalVisible, setFullDetailsModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [fullDetailsLoading, setFullDetailsLoading] = useState(false);

  const loadUsers = async (role = selectedRole) => {
    setLoading(true);
    try {
      const params = role !== 'all' ? { role } : {};
      const response = await api.get('/admin/users', { params });
      // Filter out any null or undefined items
      const usersData = (response.data.data || []).filter((user) => user != null);
      setUsers(usersData);
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(selectedRole);
  }, [selectedRole]);

  useFocusEffect(
    useCallback(() => {
      loadUsers(selectedRole);
    }, [selectedRole])
  );

  const summary = useMemo(() => {
    const verified = users.filter((u) => u && u.isEmailVerified).length;
    const active = users.filter((u) => u && u.isActive).length;
    const vendors = users.filter((u) => u && u.role === 'vendor').length;
    const delivery = users.filter((u) => u && u.role === 'delivery_partner').length;
    const customers = users.filter((u) => u && u.role === 'customer').length;

    return [
      {
        title: 'Total Users',
        value: users.length,
        icon: 'people',
        iconBg: 'rgba(20,168,0,0.12)',
        color: '#14A800',
      },
      {
        title: 'Verified Emails',
        value: verified,
        icon: 'shield-checkmark',
        iconBg: 'rgba(37,99,235,0.12)',
        color: '#2563EB',
      },
      {
        title: 'Active Accounts',
        value: active,
        icon: 'flash',
        iconBg: 'rgba(249,115,22,0.12)',
        color: '#F97316',
      },
      {
        title: 'Vendors / Delivery / Users',
        value: `${vendors} / ${delivery} / ${customers}`,
        icon: 'layers',
        iconBg: 'rgba(14,165,233,0.12)',
        color: '#0EA5E9',
      },
    ];
  }, [users]);

  const handleToggleStatus = async (userId, isActive) => {
    try {
      await api.patch(`/admin/users/${userId}/status`, { isActive: !isActive });
      loadUsers();
    } catch (error) {
      console.error('Error updating user status:', error);
    }
  };

const truncate = (value, length = 28) => {
  if (!value) return '';
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
};

const renderUser = ({ item }) => {
    if (!item) return null;
    
    // Get avatar source - prioritize profilePicture, then role-specific images
    let avatarSource = item.profilePicture;
    if (item.role === 'vendor') {
      avatarSource = item.vendorInfo?.profileImage || item.profilePicture;
    } else if (item.role === 'delivery_partner') {
      avatarSource = item.profilePicture || item.deliveryInfo?.profileImage;
    }
    
    const initials = item.name?.charAt(0)?.toUpperCase() || 'U';
    
    // Get rating based on role
    const rating = item.role === 'vendor' 
      ? item.vendorInfo?.rating 
      : item.role === 'delivery_partner' 
        ? item.deliveryInfo?.rating 
        : null;
    const ratingCount = item.role === 'vendor'
      ? item.vendorInfo?.ratingCount
      : item.role === 'delivery_partner'
        ? item.deliveryInfo?.ratingCount
        : null;

    return (
    <View style={styles.userCard}>
      <View style={styles.avatar}>
        {avatarSource ? (
          <SafeImage
            source={avatarSource}
            style={styles.avatarImage}
            placeholder={<Text style={styles.avatarText}>{initials}</Text>}
          />
        ) : (
          <Text style={styles.avatarText}>{initials}</Text>
        )}
      </View>
      <View style={styles.userInfo}>
        <View style={styles.userHeaderRow}>
        <Text style={styles.userName} numberOfLines={1} ellipsizeMode="tail">
          {item.name}
        </Text>
          <View style={[styles.badge, item.isEmailVerified ? styles.badgeVerified : styles.badgeUnverified]}>
            <Ionicons
              name={item.isEmailVerified ? 'checkmark-circle' : 'alert-circle'}
              size={14}
              color="#fff"
            />
            <Text style={styles.badgeText}>{item.isEmailVerified ? 'Verified' : 'Pending'}</Text>
          </View>
        </View>
        <Text style={styles.userEmail} numberOfLines={1} ellipsizeMode="tail">
          {item.email}
        </Text>
        <Text style={styles.userRole}>{roleLabel(item.role)}</Text>
        {rating && (
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color="#FFB800" />
            <Text style={styles.ratingText}>
              {rating.toFixed(1)}/5.0 ({ratingCount || 0} {item.role === 'vendor' ? 'orders' : 'deliveries'})
            </Text>
          </View>
        )}
      </View>
      <View style={styles.actionsColumn}>
        <TouchableOpacity
          style={styles.viewButton}
          onPress={() => {
            setSelectedUser(item);
            setViewModalVisible(true);
          }}
        >
          <Ionicons name="eye-outline" size={18} color="#14A800" />
          <Text style={styles.viewButtonText}>Details</Text>
        </TouchableOpacity>
      <TouchableOpacity
          style={[styles.statusButton, item.isActive ? styles.statusActive : styles.statusInactive]}
        onPress={() => handleToggleStatus(item._id, item.isActive)}
      >
          <Text style={styles.statusButtonText}>{item.isActive ? 'Active' : 'Inactive'}</Text>
      </TouchableOpacity>
    </View>
      </View>
  );
  };

const InfoRow = ({ icon, label, value, multiline = false, valueStyle }) => (
    <View style={styles.modalInfoRow}>
      <View style={styles.modalInfoIconWrap}>
        <Ionicons name={icon} size={20} color="#14A800" />
      </View>
      <View style={styles.modalInfoContent}>
        <Text style={styles.modalInfoLabel}>{label}</Text>
        <Text 
          style={[styles.modalInfoValue, valueStyle]} 
          numberOfLines={multiline ? 4 : 2} 
          ellipsizeMode="tail"
        >
          {value === null || typeof value === 'undefined' ? '—' : value}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>User Management</Text>
        <Text style={styles.headerSubtitle}>Monitor and manage all accounts</Text>
      </View>

      <FlatList
        data={users}
        keyExtractor={(item, index) => item?._id || `user-${index}`}
        renderItem={renderUser}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => loadUsers(selectedRole)} />}
        ListHeaderComponent={
          <>
            <View style={styles.summaryRow}>
              {summary.map((card) => (
                <View key={card.title} style={styles.summaryCard}>
                  <View style={[styles.summaryIconWrapper, { backgroundColor: card.iconBg }]}>
                    <Ionicons name={card.icon} size={20} color={card.color} />
                  </View>
                  <Text style={styles.summaryValue}>{card.value}</Text>
                  <Text style={styles.summaryLabel}>{card.title}</Text>
                </View>
              ))}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterScroll}
              contentContainerStyle={styles.filterContent}
            >
              {ROLE_FILTERS.map((role) => {
                const isActive = selectedRole === role.key;
                return (
                  <TouchableOpacity
                    key={role.key}
                    style={[styles.filterChip, isActive && styles.filterChipActive]}
                    onPress={() => setSelectedRole(role.key)}
                  >
                    <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                      {role.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        }
        ListEmptyComponent={
          !loading && (
            <View style={styles.emptyState}>
              <Ionicons name="person-circle-outline" size={56} color="#cbd5f5" />
              <Text style={styles.emptyTitle}>No users found</Text>
              <Text style={styles.emptySubtitle}>Try switching filters or refresh to see updates.</Text>
            </View>
          )
        }
      />

      {/* Preview Modal - Shows basic info */}
      <CustomModal
        visible={viewModalVisible}
        onClose={() => {
          setViewModalVisible(false);
          setSelectedUser(null);
        }}
        title="User Preview"
      >
        {selectedUser && (
          <View style={styles.previewModalContent}>
            {/* Profile Picture */}
            <View style={styles.previewAvatarContainer}>
              {(() => {
                const avatarSource = selectedUser.role === 'vendor'
                  ? selectedUser.vendorInfo?.profileImage || selectedUser.profilePicture
                  : selectedUser.role === 'delivery_partner'
                    ? selectedUser.profilePicture || selectedUser.deliveryInfo?.profileImage
                    : selectedUser.profilePicture;
                const initials = selectedUser.name?.charAt(0)?.toUpperCase() || 'U';
                
                return avatarSource ? (
                  <SafeImage
                    source={avatarSource}
                    style={styles.previewAvatarImage}
                    placeholder={
                      <View style={styles.previewAvatar}>
                        <Text style={styles.previewAvatarText}>{initials}</Text>
                      </View>
                    }
                  />
                ) : (
                  <View style={styles.previewAvatar}>
                    <Text style={styles.previewAvatarText}>{initials}</Text>
                  </View>
                );
              })()}
            </View>

            {/* Basic Info */}
            <View style={styles.previewInfoSection}>
              <Text style={styles.previewName}>{selectedUser.name || 'N/A'}</Text>
              <View style={styles.previewDetailRow}>
                <Ionicons name="mail-outline" size={16} color="#64748B" />
                <Text style={styles.previewDetailText}>{selectedUser.email || 'N/A'}</Text>
              </View>
              <View style={styles.previewDetailRow}>
                <Ionicons name="call-outline" size={16} color="#64748B" />
                <Text style={styles.previewDetailText}>{selectedUser.phone || 'Not provided'}</Text>
              </View>
              <View style={styles.previewDetailRow}>
                <Ionicons name="person-outline" size={16} color="#64748B" />
                <Text style={styles.previewDetailText}>{roleLabel(selectedUser.role)}</Text>
              </View>
            </View>

            {/* View Full Details Button */}
            <TouchableOpacity
              style={styles.viewFullDetailsButton}
              onPress={async () => {
                // Close preview modal and open full details modal while fetching live data
                setViewModalVisible(false);
                setFullDetailsModalVisible(true);
                try {
                  setFullDetailsLoading(true);
                  const res = await api.get(`/admin/users/${selectedUser._id}`);
                  if (res?.data?.data) setSelectedUser(res.data.data);
                } catch (err) {
                  console.error('Failed to fetch fresh user details:', err);
                } finally {
                  setFullDetailsLoading(false);
                }
              }}
              activeOpacity={0.9}
            >
              <Text style={styles.viewFullDetailsButtonText}>View Full Details</Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </CustomModal>

      {/* Full Details Modal */}
      <CustomModal
        visible={fullDetailsModalVisible}
        onClose={() => {
          setFullDetailsModalVisible(false);
          setSelectedUser(null);
        }}
        title="User Details"
      >
        {selectedUser && (
          <ScrollView 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.modalScrollContent, styles.modalFullContent]}
            nestedScrollEnabled={true}
          >
            {/* Profile Header */}
            {fullDetailsLoading && (
              <View style={{ padding: 14, alignItems: 'center' }}>
                <Text style={{ color: '#64748B' }}>Refreshing details…</Text>
              </View>
            )}
            <View style={styles.modalAvatarContainer}>
              {(() => {
                const avatarSource = selectedUser.role === 'vendor'
                  ? selectedUser.vendorInfo?.profileImage || selectedUser.profilePicture
                  : selectedUser.role === 'delivery_partner'
                    ? selectedUser.profilePicture || selectedUser.deliveryInfo?.profileImage
                    : selectedUser.profilePicture;
                const initials = selectedUser.name?.charAt(0)?.toUpperCase() || 'U';
                
                return avatarSource ? (
                  <SafeImage
                    source={avatarSource}
                    style={styles.modalAvatarImage}
                    placeholder={
              <View style={styles.modalAvatar}>
                        <Text style={styles.modalAvatarText}>{initials}</Text>
              </View>
                    }
                  />
                ) : (
                  <View style={styles.modalAvatar}>
                    <Text style={styles.modalAvatarText}>{initials}</Text>
                  </View>
                );
              })()}
              <Text style={styles.modalUserName}>{selectedUser.name || 'N/A'}</Text>
              <Text style={styles.modalUserEmail}>{selectedUser.email || 'N/A'}</Text>
            </View>

            {/* Account Information */}
            <View style={styles.modalSection}>
              <View style={styles.modalSectionHeader}>
                <View style={styles.modalSectionIcon}>
                <Ionicons name="information-circle" size={20} color="#14A800" />
                </View>
                <Text style={styles.modalSectionTitle}>Account Information</Text>
              </View>
              <View style={styles.modalSectionContent}>
                <InfoRow icon="mail" label="Email" value={selectedUser.email} />
                <InfoRow
                  icon={selectedUser.isEmailVerified ? 'shield-checkmark' : 'shield'}
                  label="Email Verification"
                  value={selectedUser.isEmailVerified ? 'Verified' : 'Pending'}
                  valueStyle={selectedUser.isEmailVerified ? styles.verifiedBadge : styles.pendingBadge}
                />
                <InfoRow icon="person" label="Role" value={roleLabel(selectedUser.role)} />
                <InfoRow
                  icon={selectedUser.isActive ? 'checkmark-circle' : 'close-circle'}
                  label="Status"
                  value={selectedUser.isActive ? 'Active' : 'Inactive'}
                  valueStyle={selectedUser.isActive ? styles.activeBadge : styles.inactiveBadge}
                />
                {selectedUser.createdAt && (
                  <InfoRow 
                    icon="calendar" 
                    label="Member Since" 
                    value={new Date(selectedUser.createdAt).toLocaleDateString('en-US', { 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })} 
                />
                )}

                {/* For customers, show total orders placed (safe fallbacks) */}
                {selectedUser.role === 'customer' && (
                  <InfoRow
                    icon="cart"
                    label="Total Orders Placed"
                    value={
                      selectedUser.orderCount ?? selectedUser.totalOrders ?? selectedUser.orders?.length ?? selectedUser.vendorInfo?.totalOrders ?? 0
                    }
                  />
                )}
              </View>
            </View>

            {/* Contact Information */}
            <View style={styles.modalSection}>
              <View style={styles.modalSectionHeader}>
                <View style={styles.modalSectionIcon}>
                <Ionicons name="call" size={20} color="#14A800" />
                </View>
                <Text style={styles.modalSectionTitle}>Contact Information</Text>
              </View>
              <View style={styles.modalSectionContent}>
                <InfoRow icon="call" label="Phone" value={selectedUser.phone || 'Not provided'} />
                <InfoRow icon="location" label="Address" value={selectedUser.address || selectedUser.location || 'Not provided'} multiline={true} />
                {selectedUser.latitude && selectedUser.longitude && (
                  <InfoRow 
                    icon="map" 
                    label="Coordinates" 
                    value={`${selectedUser.latitude.toFixed(6)}, ${selectedUser.longitude.toFixed(6)}`} 
                  />
                )}
              </View>
            </View>

            {/* Ratings Section */}
            {(() => {
              const isCustomer = selectedUser.role === 'customer';
              const isVendor = selectedUser.role === 'vendor';
              const isDelivery = selectedUser.role === 'delivery_partner';

              // Customers: do NOT show Ratings & Performance (or vendor/delivery details) — show total orders instead
              if (isCustomer) return null;

              // Vendors: only show vendor rating (food/restaurant) — do not show delivery ratings
              if (isVendor && selectedUser.vendorInfo?.rating) {
                return (
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <View style={styles.modalSectionIcon}>
                        <Ionicons name="star" size={20} color="#FFB800" />
                      </View>
                      <Text style={styles.modalSectionTitle}>Ratings & Performance</Text>
                    </View>
                    <View style={styles.modalSectionContent}>
                      <View style={styles.ratingCard}>
                        <View style={styles.ratingHeader}>
                          <Ionicons name="star" size={24} color="#FFB800" />
                          <Text style={styles.ratingValue}>
                            {selectedUser.vendorInfo.rating.toFixed(1)}/5.0
                          </Text>
                        </View>
                        <Text style={styles.ratingCount}>
                          Based on {selectedUser.vendorInfo.ratingCount || 0} order{selectedUser.vendorInfo.ratingCount !== 1 ? 's' : ''}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              }

              // Delivery partners: only show delivery-related rating (deliveries) — do not show vendor ratings
              if (isDelivery && selectedUser.deliveryInfo?.rating) {
                return (
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <View style={styles.modalSectionIcon}>
                        <Ionicons name="star" size={20} color="#FFB800" />
                      </View>
                      <Text style={styles.modalSectionTitle}>Ratings & Performance</Text>
                    </View>
                    <View style={styles.modalSectionContent}>
                      <View style={styles.ratingCard}>
                        <View style={styles.ratingHeader}>
                          <Ionicons name="bicycle" size={24} color="#14A800" />
                          <Text style={styles.ratingValue}>
                            {selectedUser.deliveryInfo.rating.toFixed(1)}/5.0
                          </Text>
                        </View>
                        <Text style={styles.ratingCount}>
                          Based on {selectedUser.deliveryInfo.ratingCount || 0} deliver{selectedUser.deliveryInfo.ratingCount !== 1 ? 'ies' : 'y'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              }

              return null;
            })()}
            

            {/* Restaurant Information */}
            {selectedUser.vendorInfo && selectedUser.role === 'vendor' && (
              <View style={styles.modalSection}>
                <View style={styles.modalSectionHeader}>
                  <View style={styles.modalSectionIcon}>
                  <Ionicons name="restaurant" size={20} color="#14A800" />
                  </View>
                  <Text style={styles.modalSectionTitle}>Restaurant Information</Text>
                </View>
                <View style={styles.modalSectionContent}>
                  <InfoRow icon="storefront" label="Cafe Name" value={selectedUser.vendorInfo?.cafeName || 'Not set'} />
                  <InfoRow icon="location" label="Location" value={selectedUser.vendorInfo?.location || 'Not set'} multiline={true} />
                  {selectedUser.vendorInfo?.cuisines && selectedUser.vendorInfo.cuisines.length > 0 && (
                    <InfoRow 
                      icon="restaurant" 
                      label="Cuisines" 
                      value={selectedUser.vendorInfo.cuisines.join(', ')} 
                      multiline={true}
                    />
                  )}
                  {selectedUser.vendorInfo?.priceForOne && (
                    <InfoRow 
                      icon="cash" 
                      label="Price for One" 
                      value={`$${selectedUser.vendorInfo.priceForOne.toFixed(2)}`} 
                    />
                  )}
                  {selectedUser.vendorInfo?.averageDeliveryTime && (
                    <InfoRow 
                      icon="time" 
                      label="Average Delivery Time" 
                      value={selectedUser.vendorInfo.averageDeliveryTime} 
                    />
                  )}
                  <InfoRow
                    icon={selectedUser.vendorInfo?.isOpen ? 'lock-open' : 'lock-closed'}
                    label="Restaurant Status"
                    value={selectedUser.vendorInfo?.isOpen ? 'Open' : 'Closed'}
                    valueStyle={selectedUser.vendorInfo?.isOpen ? styles.openBadge : styles.closedBadge}
                  />
                </View>
              </View>
            )}

            {/* Delivery Partner Information */}
            {selectedUser.deliveryInfo && selectedUser.role === 'delivery_partner' && (
              <View style={styles.modalSection}>
                <View style={styles.modalSectionHeader}>
                  <View style={styles.modalSectionIcon}>
                    <Ionicons name="bicycle" size={20} color="#14A800" />
                  </View>
                  <Text style={styles.modalSectionTitle}>Delivery Partner Information</Text>
                </View>
                <View style={styles.modalSectionContent}>
                  {selectedUser.deliveryInfo?.vehicleType && (
                    <InfoRow icon="car" label="Vehicle Type" value={selectedUser.deliveryInfo.vehicleType} />
                  )}
                  {selectedUser.deliveryInfo?.vehicleNumber && (
                    <InfoRow icon="card" label="Vehicle Number" value={selectedUser.deliveryInfo.vehicleNumber} />
                  )}
                  {selectedUser.deliveryInfo?.licenseNumber && (
                    <InfoRow icon="id-card" label="License Number" value={selectedUser.deliveryInfo.licenseNumber} />
                  )}
                  {selectedUser.deliveryInfo?.serviceRadius && (
                    <InfoRow 
                      icon="navigate-circle" 
                      label="Service Radius" 
                      value={`${selectedUser.deliveryInfo.serviceRadius} km`} 
                    />
                  )}
                  {selectedUser.deliveryInfo?.bio && (
                    <InfoRow icon="document-text" label="Bio" value={selectedUser.deliveryInfo.bio} multiline={true} />
                  )}
                  <InfoRow
                    icon={selectedUser.deliveryInfo?.isAvailable ? 'radio-button-on' : 'radio-button-off'}
                    label="Availability"
                    value={selectedUser.deliveryInfo?.isAvailable ? 'Online' : 'Offline'}
                    valueStyle={selectedUser.deliveryInfo?.isAvailable ? styles.onlineBadge : styles.offlineBadge}
                  />
                  {selectedUser.deliveryInfo?.lastOnline && (
                    <InfoRow 
                      icon="time" 
                      label="Last Online" 
                      value={new Date(selectedUser.deliveryInfo.lastOnline).toLocaleString()} 
              />
                  )}
            </View>
              </View>
            )}
          </ScrollView>
        )}
      </CustomModal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#14A800',
    paddingTop: 52,
    paddingBottom: 28,
    paddingHorizontal: 22,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.85)',
    marginTop: 6,
    fontSize: 13,
    fontWeight: '500',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 20,
    marginBottom: 20,
    gap: 14,
  },
  summaryCard: {
    flexBasis: '47%',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  summaryIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  summaryLabel: {
    marginTop: 6,
    color: '#475569',
    fontWeight: '600',
    fontSize: 12,
  },
  filterScroll: {
    marginBottom: 16,
  },
  filterContent: {
    paddingVertical: 6,
    gap: 10,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#14A800',
  },
  filterChipText: {
    color: '#475569',
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 18,
    marginBottom: 14,
    shadowColor: '#1e293b',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  avatarText: {
    color: '#14A800',
    fontWeight: '800',
    fontSize: 18,
  },
  userInfo: {
    flex: 1,
    gap: 6,
  },
  userHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  userEmail: {
    color: '#64748B',
    fontSize: 13,
    width: '95%',
  },
  userRole: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  badgeVerified: {
    backgroundColor: '#22C55E',
  },
  badgeUnverified: {
    backgroundColor: '#F97316',
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  actionsColumn: {
    alignItems: 'flex-end',
    gap: 10,
  },
  viewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  viewButtonText: {
    color: '#14A800',
    fontWeight: '700',
    fontSize: 12,
  },
  statusButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
  },
  statusActive: {
    backgroundColor: '#22C55E',
  },
  statusInactive: {
    backgroundColor: '#EF4444',
  },
  statusButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
  },
  emptySubtitle: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  modalScrollContent: {
    paddingBottom: 24,
  },
  modalFullContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 36,
    flexGrow: 1,
  },
  modalAvatarContainer: {
    alignItems: 'center',
    marginBottom: 32,
    paddingBottom: 28,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: 3,
    borderColor: '#14A800',
    shadowColor: '#14A800',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  modalAvatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#14A800',
  },
  modalAvatarText: {
    color: '#14A800',
    fontSize: 40,
    fontWeight: '800',
  },
  modalUserName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  modalUserEmail: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '500',
  },
  modalSection: {
    marginBottom: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  modalSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    gap: 10,
  },
  modalSectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  modalSectionContent: {
    gap: 0,
  },
  modalInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 16,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalInfoIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    marginTop: 2,
    flexShrink: 0,
  },
  modalInfoContent: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  modalInfoLabel: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 0.1,
    textTransform: 'uppercase',
  },
  modalInfoValue: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
    flexShrink: 1,
  },
  ratingCard: {
    backgroundColor: '#FFF9E6',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  ratingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  ratingValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  ratingCount: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  modalActions: {
    marginTop: 12,
    gap: 12,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  verifiedBadge: {
    color: '#22C55E',
    fontWeight: '700',
  },
  pendingBadge: {
    color: '#F97316',
    fontWeight: '700',
  },
  activeBadge: {
    color: '#22C55E',
    fontWeight: '700',
  },
  inactiveBadge: {
    color: '#EF4444',
    fontWeight: '700',
  },
  openBadge: {
    color: '#22C55E',
    fontWeight: '700',
  },
  closedBadge: {
    color: '#EF4444',
    fontWeight: '700',
  },
  onlineBadge: {
    color: '#22C55E',
    fontWeight: '700',
  },
  offlineBadge: {
    color: '#64748B',
    fontWeight: '700',
  },
  previewModalContent: {
    padding: 20,
    alignItems: 'center',
  },
  previewAvatarContainer: {
    marginBottom: 20,
  },
  previewAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#14A800',
  },
  previewAvatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: '#14A800',
  },
  previewAvatarText: {
    color: '#14A800',
    fontSize: 32,
    fontWeight: '800',
  },
  previewInfoSection: {
    width: '100%',
    marginBottom: 24,
    gap: 12,
  },
  previewName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  previewDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  previewDetailText: {
    fontSize: 15,
    color: '#475569',
    fontWeight: '500',
    flex: 1,
  },
  viewFullDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#14A800',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    width: '100%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  viewFullDetailsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});

export default UserManagementScreen;

