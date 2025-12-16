import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const InfoRow = ({ icon, label, value }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoIconWrap}>
      <Ionicons name={icon} size={18} color="#14A800" />
    </View>
    <View style={styles.infoContent}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || '—'}</Text>
    </View>
  </View>
);

const AdminUserDetailScreen = ({ route, navigation }) => {
  const user = route.params?.user;

  if (!user) {
    return (
      <View style={styles.emptyState}>
        <Ionicons name="alert-circle" size={40} color="#94a3b8" />
        <Text style={styles.emptyText}>User details unavailable.</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={18} color="#14A800" />
          <Text style={styles.backText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.hero}>
        <TouchableOpacity style={styles.heroBack} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.heroTitle}>User Details</Text>
        <Text style={styles.heroSubtitle}>Review account information</Text>
        <View style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user.name?.charAt(0)?.toUpperCase() || 'U'}</Text>
          </View>
          <View style={styles.heroInfo}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            <View style={styles.roleBadge}>
              <Ionicons name="ribbon" size={14} color="#22C55E" />
              <Text style={styles.roleBadgeText}>{user.role?.replace('_', ' ').toUpperCase()}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <InfoRow icon="mail" label="Email" value={user.email} />
        <InfoRow
          icon={user.isEmailVerified ? 'shield-checkmark' : 'shield'}
          label="Email verification"
          value={user.isEmailVerified ? 'Verified' : 'Pending'}
        />
        <InfoRow icon="person" label="Role" value={user.role?.replace('_', ' ')} />
        <InfoRow
          icon="checkmark-circle"
          label="Status"
          value={user.isActive ? 'Active' : 'Inactive'}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact</Text>
        <InfoRow icon="call" label="Phone" value={user.phone} />
        <InfoRow icon="location" label="Address" value={user.address} />
      </View>

      {(user.vendorInfo || user.deliveryInfo) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Additional Info</Text>
          {user.vendorInfo && (
            <InfoRow
              icon="storefront"
              label="Cafe"
              value={`${user.vendorInfo?.cafeName || '—'} | ${user.vendorInfo?.location || ''}`}
            />
          )}
          {user.deliveryInfo && (
            <>
              <InfoRow
                icon="bicycle"
                label="Vehicle"
                value={user.deliveryInfo?.vehicleType}
              />
              <InfoRow
                icon="card"
                label="License"
                value={user.deliveryInfo?.licenseNumber}
              />
            </>
          )}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Activity</Text>
        <InfoRow
          icon="calendar"
          label="Joined"
          value={user.createdAt ? new Date(user.createdAt).toLocaleString() : '—'}
        />
        <InfoRow
          icon="refresh"
          label="Last update"
          value={user.updatedAt ? new Date(user.updatedAt).toLocaleString() : '—'}
        />
        <InfoRow icon="star" label="Loyalty points" value={String(user.loyaltyPoints || 0)} />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  hero: {
    backgroundColor: '#14A800',
    paddingTop: 54,
    paddingHorizontal: 22,
    paddingBottom: 70,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  heroBack: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  heroTitle: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginTop: 6,
    fontWeight: '500',
  },
  heroCard: {
    marginTop: 24,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 22,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#15803D',
    fontSize: 24,
    fontWeight: '800',
  },
  heroInfo: {
    flex: 1,
    gap: 6,
  },
  userName: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  userEmail: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
  },
  roleBadge: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(34,197,94,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roleBadgeText: {
    color: '#BBF7D0',
    fontWeight: '700',
    fontSize: 12,
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#E2E8F0',
  },
  infoIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  infoValue: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    gap: 16,
  },
  emptyText: {
    color: '#475569',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
  },
  backText: {
    color: '#14A800',
    fontWeight: '700',
  },
});

export default AdminUserDetailScreen;
