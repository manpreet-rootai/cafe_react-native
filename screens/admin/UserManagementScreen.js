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
  const [selectedUser, setSelectedUser] = useState(null);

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
    
    const avatarSource =
      item.role === 'vendor'
        ? item.vendorInfo?.profileImage || item.profilePicture
        : item.profilePicture;
    const initials = item.name?.charAt(0)?.toUpperCase() || 'U';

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

const InfoRow = ({ icon, label, value, multiline = false }) => (
    <View style={styles.modalInfoRow}>
      <View style={styles.modalInfoIconWrap}>
        <Ionicons name={icon} size={20} color="#14A800" />
      </View>
      <View style={styles.modalInfoContent}>
        <Text style={styles.modalInfoLabel}>{label}</Text>
        <Text 
          style={styles.modalInfoValue} 
          numberOfLines={multiline ? 4 : 2} 
          ellipsizeMode="tail"
        >
          {value || '—'}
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

      <CustomModal
        visible={viewModalVisible}
        onClose={() => {
          setViewModalVisible(false);
          setSelectedUser(null);
        }}
        title="User Details"
      >
        {selectedUser && (
          <ScrollView 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}
          >
            <View style={styles.modalAvatarContainer}>
              <View style={styles.modalAvatar}>
                <Text style={styles.modalAvatarText}>
                  {selectedUser.name?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              </View>
              <Text style={styles.modalUserName}>{selectedUser.name}</Text>
              <Text style={styles.modalUserEmail}>{selectedUser.email}</Text>
            </View>

            <View style={styles.modalSection}>
              <View style={styles.modalSectionHeader}>
                <Ionicons name="information-circle" size={20} color="#14A800" />
                <Text style={styles.modalSectionTitle}>Account Information</Text>
              </View>
              <View style={styles.modalSectionContent}>
                <InfoRow icon="mail" label="Email" value={selectedUser.email} />
                <InfoRow
                  icon={selectedUser.isEmailVerified ? 'shield-checkmark' : 'shield'}
                  label="Email Verification"
                  value={selectedUser.isEmailVerified ? 'Verified' : 'Pending'}
                />
                <InfoRow icon="person" label="Role" value={roleLabel(selectedUser.role)} />
                <InfoRow
                  icon="checkmark-circle"
                  label="Status"
                  value={selectedUser.isActive ? 'Active' : 'Inactive'}
                />
              </View>
            </View>

            <View style={styles.modalSection}>
              <View style={styles.modalSectionHeader}>
                <Ionicons name="call" size={20} color="#14A800" />
                <Text style={styles.modalSectionTitle}>Contact</Text>
              </View>
              <View style={styles.modalSectionContent}>
                <InfoRow icon="call" label="Phone" value={selectedUser.phone} />
                <InfoRow icon="location" label="Address" value={selectedUser.address} multiline={true} />
              </View>
            </View>

            {selectedUser.vendorInfo && (
              <View style={styles.modalSection}>
                <View style={styles.modalSectionHeader}>
                  <Ionicons name="restaurant" size={20} color="#14A800" />
                  <Text style={styles.modalSectionTitle}>Restaurant Info</Text>
                </View>
                <View style={styles.modalSectionContent}>
                  <InfoRow icon="storefront" label="Cafe Name" value={selectedUser.vendorInfo?.cafeName} />
                  <InfoRow icon="location" label="Location" value={selectedUser.vendorInfo?.location} multiline={true} />
                </View>
              </View>
            )}

            <View style={styles.modalActions}>
              <ActionButton
                label="View Full Details"
                icon="arrow-forward"
                onPress={() => {
                  setViewModalVisible(false);
                  navigation.navigate('UserDetails', { user: selectedUser });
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
  modalAvatarContainer: {
    alignItems: 'center',
    marginBottom: 28,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalAvatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#14A800',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  modalAvatarText: {
    color: '#14A800',
    fontSize: 36,
    fontWeight: '800',
  },
  modalUserName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  modalUserEmail: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '500',
  },
  modalSection: {
    marginBottom: 24,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  modalSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  modalSectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 0.2,
  },
  modalSectionContent: {
    gap: 0,
  },
  modalInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#E8F0F5',
  },
  modalInfoIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    marginTop: 2,
    flexShrink: 0,
    shadowColor: '#14A800',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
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
    marginBottom: 6,
    letterSpacing: 0.1,
  },
  modalInfoValue: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    flexShrink: 1,
  },
  modalActions: {
    marginTop: 20,
    marginBottom: 8,
  },
  modalScrollContent: {
    paddingBottom: 24,
    flexGrow: 1,
  },
});

export default UserManagementScreen;

