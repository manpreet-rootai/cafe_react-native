import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import api from '../../config/api';
import { Ionicons } from '@expo/vector-icons';
import { CustomModal, ActionButton } from '../../components/Modal';

const VendorManagementScreen = () => {
  const navigation = useNavigation();
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [resetPasswordModalVisible, setResetPasswordModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingVendorId, setDeletingVendorId] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    cafeName: '',
    location: '',
    latitude: '',
    longitude: '',
    cuisines: '',
    priceForOne: '',
    isActive: true,
  });

  const [resetPasswordData, setResetPasswordData] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  const loadVendors = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/vendors');
      setVendors(response.data.data || []);
    } catch (error) {
      console.error('Error loading vendors:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to load vendors');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadVendors();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVendors();
    }, [loadVendors])
  );

  const handleCreateVendor = async () => {
    if (!formData.name || !formData.email || !formData.password || !formData.cafeName) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (formData.password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phone: formData.phone,
        cafeName: formData.cafeName,
        location: formData.location,
        latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
        longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
        cuisines: formData.cuisines ? formData.cuisines.split(',').map((c) => c.trim()) : [],
        priceForOne: formData.priceForOne ? parseFloat(formData.priceForOne) : undefined,
        isActive: formData.isActive,
      };

      await api.post('/admin/create-vendor', payload);
      Alert.alert('Success', 'Vendor account created successfully');
      setCreateModalVisible(false);
      resetForm();
      loadVendors();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to create vendor');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateVendor = async () => {
    if (!selectedVendor) return;

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        cafeName: formData.cafeName,
        location: formData.location,
        latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
        longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
        cuisines: formData.cuisines ? formData.cuisines.split(',').map((c) => c.trim()) : [],
        priceForOne: formData.priceForOne ? parseFloat(formData.priceForOne) : undefined,
        isActive: formData.isActive,
      };

      await api.patch(`/admin/vendors/${selectedVendor._id}`, payload);
      Alert.alert('Success', 'Vendor updated successfully');
      setEditModalVisible(false);
      resetForm();
      loadVendors();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to update vendor');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!selectedVendor) return;

    if (!resetPasswordData.newPassword || resetPasswordData.newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    if (resetPasswordData.newPassword !== resetPasswordData.confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/admin/vendors/${selectedVendor._id}/reset-password`, {
        newPassword: resetPasswordData.newPassword,
      });
      Alert.alert('Success', 'Password reset successfully');
      setResetPasswordModalVisible(false);
      setResetPasswordData({ newPassword: '', confirmPassword: '' });
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDeleteVendor = (vendor) => {
    Alert.alert(
      'Delete Vendor',
      'This will permanently remove the vendor account, menu items and associated data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => handleDeleteVendor(vendor._id),
        },
      ]
    );
  };

  const handleDeleteVendor = async (vendorId) => {
    try {
      setDeletingVendorId(vendorId);
      await api.delete(`/admin/vendors/${vendorId}`);
      Alert.alert('Deleted', 'Vendor removed permanently');
      loadVendors();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to delete vendor');
    } finally {
      setDeletingVendorId(null);
    }
  };

  const handleToggleStatus = async (vendor) => {
    try {
      await api.patch(`/admin/vendors/${vendor._id}`, {
        isActive: !vendor.isActive,
      });
      Alert.alert('Success', `Vendor ${vendor.isActive ? 'deactivated' : 'activated'} successfully`);
      loadVendors();
    } catch (error) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to update status');
    }
  };

  const openEditModal = (vendor) => {
    setSelectedVendor(vendor);
    setFormData({
      name: vendor.name || '',
      email: vendor.email || '',
      password: '',
      phone: vendor.phone || '',
      cafeName: vendor.vendorInfo?.cafeName || '',
      location: vendor.vendorInfo?.location || '',
      latitude: vendor.vendorInfo?.latitude?.toString() || '',
      longitude: vendor.vendorInfo?.longitude?.toString() || '',
      cuisines: vendor.vendorInfo?.cuisines?.join(', ') || '',
      priceForOne: vendor.vendorInfo?.priceForOne?.toString() || '',
      isActive: vendor.isActive !== false,
    });
    setEditModalVisible(true);
  };

  const openViewModal = (vendor) => {
    setSelectedVendor(vendor);
    setViewModalVisible(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      phone: '',
      cafeName: '',
      location: '',
      latitude: '',
      longitude: '',
      cuisines: '',
      priceForOne: '',
      isActive: true,
    });
    setSelectedVendor(null);
  };

  const renderVendorCard = ({ item }) => (
    <TouchableOpacity
      style={styles.vendorCard}
      onPress={() => openViewModal(item)}
    >
      <View style={styles.vendorHeader}>
        <View style={styles.vendorInfo}>
          <Text style={styles.vendorName}>{item.name}</Text>
          <Text style={styles.vendorEmail}>{item.email}</Text>
          <Text style={styles.vendorCafe}>{item.vendorInfo?.cafeName || 'No restaurant name'}</Text>
        </View>
        <View style={[styles.statusBadge, item.isActive ? styles.statusActive : styles.statusInactive]}>
          <Text style={styles.statusText}>{item.isActive ? 'Active' : 'Inactive'}</Text>
        </View>
      </View>
      <View style={styles.vendorActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openEditModal(item)}
        >
          <Ionicons name="pencil" size={18} color="#14A800" />
          <Text style={styles.actionButtonText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => {
            setSelectedVendor(item);
            setResetPasswordModalVisible(true);
          }}
        >
          <Ionicons name="key" size={18} color="#0EA5E9" />
          <Text style={styles.actionButtonText}>Reset Password</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleToggleStatus(item)}
        >
          <Ionicons
            name={item.isActive ? 'ban' : 'checkmark-circle'}
            size={18}
            color={item.isActive ? '#F97316' : '#14A800'}
          />
          <Text style={styles.actionButtonText}>
            {item.isActive ? 'Deactivate' : 'Activate'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => confirmDeleteVendor(item)}
          disabled={deletingVendorId === item._id}
        >
          {deletingVendorId === item._id ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="trash" size={18} color="#fff" />
              <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Vendor Management</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            resetForm();
            setCreateModalVisible(true);
          }}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={vendors}
        keyExtractor={(item) => item._id}
        renderItem={renderVendorCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadVendors} tintColor="#14A800" />
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color="#14A800" />
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="storefront-outline" size={48} color="#94A3B8" />
              <Text style={styles.emptyTitle}>No vendors found</Text>
              <Text style={styles.emptySubtitle}>Create a new vendor account to get started</Text>
            </View>
          )
        }
      />

      {/* Create Vendor Modal */}
      <CustomModal
        visible={createModalVisible}
        onClose={() => {
          setCreateModalVisible(false);
          resetForm();
        }}
        title="Create Vendor Account"
      >
        <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.inputLabel}>Vendor Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter vendor name"
            value={formData.name}
            onChangeText={(text) => setFormData({ ...formData, name: text })}
          />

          <Text style={styles.inputLabel}>Email *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter email"
            value={formData.email}
            onChangeText={(text) => setFormData({ ...formData, email: text })}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.inputLabel}>Password *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter password (min 6 characters)"
            value={formData.password}
            onChangeText={(text) => setFormData({ ...formData, password: text })}
            secureTextEntry
          />

          <Text style={styles.inputLabel}>Phone</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter phone number"
            value={formData.phone}
            onChangeText={(text) => setFormData({ ...formData, phone: text })}
            keyboardType="phone-pad"
          />

          <Text style={styles.inputLabel}>Restaurant Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter restaurant name"
            value={formData.cafeName}
            onChangeText={(text) => setFormData({ ...formData, cafeName: text })}
          />

          <Text style={styles.inputLabel}>Location</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter restaurant location"
            value={formData.location}
            onChangeText={(text) => setFormData({ ...formData, location: text })}
          />

          <Text style={styles.inputLabel}>Latitude</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter latitude"
            value={formData.latitude}
            onChangeText={(text) => setFormData({ ...formData, latitude: text })}
            keyboardType="numeric"
          />

          <Text style={styles.inputLabel}>Longitude</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter longitude"
            value={formData.longitude}
            onChangeText={(text) => setFormData({ ...formData, longitude: text })}
            keyboardType="numeric"
          />

          <Text style={styles.inputLabel}>Cuisines (comma separated)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Italian, Pizza, Pasta"
            value={formData.cuisines}
            onChangeText={(text) => setFormData({ ...formData, cuisines: text })}
          />

          <Text style={styles.inputLabel}>Price for One</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter average price"
            value={formData.priceForOne}
            onChangeText={(text) => setFormData({ ...formData, priceForOne: text })}
            keyboardType="numeric"
          />

          <View style={styles.modalActions}>
            <ActionButton
              label="Cancel"
              variant="secondary"
              onPress={() => {
                setCreateModalVisible(false);
                resetForm();
              }}
              style={styles.modalButton}
            />
            <ActionButton
              label="Create Vendor"
              icon="add"
              onPress={handleCreateVendor}
              style={styles.modalButton}
              disabled={submitting}
            />
          </View>
        </ScrollView>
      </CustomModal>

      {/* Edit Vendor Modal */}
      <CustomModal
        visible={editModalVisible}
        onClose={() => {
          setEditModalVisible(false);
          resetForm();
        }}
        title="Edit Vendor Account"
      >
        <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.inputLabel}>Vendor Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter vendor name"
            value={formData.name}
            onChangeText={(text) => setFormData({ ...formData, name: text })}
          />

          <Text style={styles.inputLabel}>Email *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter email"
            value={formData.email}
            onChangeText={(text) => setFormData({ ...formData, email: text })}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.inputLabel}>Phone</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter phone number"
            value={formData.phone}
            onChangeText={(text) => setFormData({ ...formData, phone: text })}
            keyboardType="phone-pad"
          />

          <Text style={styles.inputLabel}>Restaurant Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter restaurant name"
            value={formData.cafeName}
            onChangeText={(text) => setFormData({ ...formData, cafeName: text })}
          />

          <Text style={styles.inputLabel}>Location</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter restaurant location"
            value={formData.location}
            onChangeText={(text) => setFormData({ ...formData, location: text })}
          />

          <Text style={styles.inputLabel}>Latitude</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter latitude"
            value={formData.latitude}
            onChangeText={(text) => setFormData({ ...formData, latitude: text })}
            keyboardType="numeric"
          />

          <Text style={styles.inputLabel}>Longitude</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter longitude"
            value={formData.longitude}
            onChangeText={(text) => setFormData({ ...formData, longitude: text })}
            keyboardType="numeric"
          />

          <Text style={styles.inputLabel}>Cuisines (comma separated)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Italian, Pizza, Pasta"
            value={formData.cuisines}
            onChangeText={(text) => setFormData({ ...formData, cuisines: text })}
          />

          <Text style={styles.inputLabel}>Price for One</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter average price"
            value={formData.priceForOne}
            onChangeText={(text) => setFormData({ ...formData, priceForOne: text })}
            keyboardType="numeric"
          />

          <View style={styles.checkboxRow}>
            <TouchableOpacity
              style={styles.checkbox}
              onPress={() => setFormData({ ...formData, isActive: !formData.isActive })}
            >
              <Ionicons
                name={formData.isActive ? 'checkbox' : 'checkbox-outline'}
                size={24}
                color={formData.isActive ? '#14A800' : '#94A3B8'}
              />
              <Text style={styles.checkboxLabel}>Account Active</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.modalActions}>
            <ActionButton
              label="Cancel"
              variant="secondary"
              onPress={() => {
                setEditModalVisible(false);
                resetForm();
              }}
              style={styles.modalButton}
            />
            <ActionButton
              label="Update Vendor"
              icon="save"
              onPress={handleUpdateVendor}
              style={styles.modalButton}
              disabled={submitting}
            />
          </View>
        </ScrollView>
      </CustomModal>

      {/* View Vendor Modal */}
      <CustomModal
        visible={viewModalVisible}
        onClose={() => {
          setViewModalVisible(false);
          setSelectedVendor(null);
        }}
        title="Vendor Details"
      >
        {selectedVendor && (
          <ScrollView style={styles.modalContent}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Name:</Text>
              <Text style={styles.detailValue}>{selectedVendor.name}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Email:</Text>
              <Text style={styles.detailValue}>{selectedVendor.email}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Phone:</Text>
              <Text style={styles.detailValue}>{selectedVendor.phone || 'N/A'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Restaurant:</Text>
              <Text style={styles.detailValue}>{selectedVendor.vendorInfo?.cafeName || 'N/A'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Location:</Text>
              <Text style={styles.detailValue}>{selectedVendor.vendorInfo?.location || 'N/A'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Status:</Text>
              <Text
                style={[
                  styles.detailValue,
                  selectedVendor.isActive ? styles.statusActiveText : styles.statusInactiveText,
                ]}
              >
                {selectedVendor.isActive ? 'Active' : 'Inactive'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Created By:</Text>
              <Text style={styles.detailValue}>
                {selectedVendor.createdBy?.name || 'System'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Created At:</Text>
              <Text style={styles.detailValue}>
                {new Date(selectedVendor.createdAt).toLocaleString()}
              </Text>
            </View>
          </ScrollView>
        )}
      </CustomModal>

      {/* Reset Password Modal */}
      <CustomModal
        visible={resetPasswordModalVisible}
        onClose={() => {
          setResetPasswordModalVisible(false);
          setResetPasswordData({ newPassword: '', confirmPassword: '' });
        }}
        title="Reset Vendor Password"
      >
        {selectedVendor && (
          <View style={styles.modalContent}>
            <Text style={styles.modalSubtitle}>Reset password for: {selectedVendor.name}</Text>

            <Text style={styles.inputLabel}>New Password *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter new password (min 6 characters)"
              value={resetPasswordData.newPassword}
              onChangeText={(text) => setResetPasswordData({ ...resetPasswordData, newPassword: text })}
              secureTextEntry
            />

            <Text style={styles.inputLabel}>Confirm Password *</Text>
            <TextInput
              style={styles.input}
              placeholder="Confirm new password"
              value={resetPasswordData.confirmPassword}
              onChangeText={(text) =>
                setResetPasswordData({ ...resetPasswordData, confirmPassword: text })
              }
              secureTextEntry
            />

            <View style={styles.modalActions}>
              <ActionButton
                label="Cancel"
                variant="secondary"
                onPress={() => {
                  setResetPasswordModalVisible(false);
                  setResetPasswordData({ newPassword: '', confirmPassword: '' });
                }}
                style={styles.modalButton}
              />
              <ActionButton
                label="Reset Password"
                icon="key"
                onPress={handleResetPassword}
                style={styles.modalButton}
                disabled={submitting}
              />
            </View>
          </View>
        )}
      </CustomModal>
    </View>
  );
};

const styles = StyleSheet.create({
  // Screen
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  // Header
  header: {
    backgroundColor: '#14A800',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // List
  listContent: {
    padding: 15,
  },

  // Vendor Card
  vendorCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  vendorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  vendorInfo: {
    flex: 1,
    paddingRight: 10,
  },
  vendorName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  vendorEmail: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 4,
  },
  vendorCafe: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },

  // Status Badge
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusActive: {
    backgroundColor: '#D1FAE5',
  },
  statusInactive: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },

  // Vendor Actions (2x2 Buttons)
  vendorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionButton: {
    width: '48%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  deleteButton: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  deleteButtonText: {
    color: '#fff',
  },

  // Empty State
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

  // Modal
  modalContent: {
    maxHeight: 500,
    paddingHorizontal: 18,
  },
  modalSubtitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475467',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F2F4F7',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    color: '#101828',
  },

  // Checkbox
  checkboxRow: {
    marginTop: 12,
    marginBottom: 8,
  },
  checkbox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '600',
  },

  // Modal Actions
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 10,
  },
  modalButton: {
    flex: 1,
  },

  // Detail Rows
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  detailValue: {
    fontSize: 14,
    color: '#0F172A',
    flex: 1,
    textAlign: 'right',
  },
  statusActiveText: {
    color: '#14A800',
    fontWeight: '600',
  },
  statusInactiveText: {
    color: '#F97316',
    fontWeight: '600',
  },
});

export default VendorManagementScreen;

