import React, { useState } from 'react';
import { Keyboard } from 'react-native';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getApiBaseURL } from '../../config/api';

const issueOptions = [
  'I did not receive this order',
  'Item portion size is not adequate',
  'Report a safety incident',
  'Items delivered are incorrect or wrong',
  'Items quality is poor',
  'Items has spillage issue',
  'I have coupon related query for this order',
  'Payment and billing related query',
];

const HelpSupportScreen = () => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    issueType: '',
    message: '',
  });

  const handleSelectIssue = (item) => {
    setForm({ ...form, issueType: item });
    setShowDropdown(false);
  };

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }

    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim() || !form.phone.trim() || !form.issueType.trim() || !form.message.trim()) {
      Alert.alert('Missing info', 'Please fill in all fields and describe your issue.');
      return;
    }

    try {
      setSubmitting(true);
      Keyboard.dismiss();

      // Prepare payload with explicit field names
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        issueType: form.issueType.trim(),
        message: form.message.trim(),
      };

      // Debug log (remove in production)
      console.log('Sending support request:', payload);

      const baseURL = await getApiBaseURL();
      const response = await fetch(`${baseURL}/support/send-mail`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to send your request right now.');
      }

      Alert.alert('Success', data.message || 'Support request sent successfully.');
      setForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        issueType: '',
        message: '',
      });
    } catch (error) {
      Alert.alert('Error', error.message || 'Network request failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

      {/* Header */}
      <Text style={styles.headerTitle}>Help & Support</Text>
      <Text style={styles.subtitle}>Tell us how we can help you</Text>

      <View style={styles.card}>

        {/* Name Fields */}
        <View style={styles.row}>
          <View style={styles.inputBlock}>
            <Text style={styles.label}>First Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter first name"
              value={form.firstName}
              onChangeText={(text) => setForm({ ...form, firstName: text })}
            />
          </View>

          <View style={styles.inputBlock}>
            <Text style={styles.label}>Last Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter last name"
              value={form.lastName}
              onChangeText={(text) => setForm({ ...form, lastName: text })}
            />
          </View>
        </View>

        {/* Email */}
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter email"
          keyboardType="email-address"
          value={form.email}
          onChangeText={(text) => setForm({ ...form, email: text })}
        />

        {/* Phone */}
        <Text style={styles.label}>Contact Number</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter contact number"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(text) => setForm({ ...form, phone: text })}
        />

        {/* Dropdown */}
        <Text style={styles.label}>Select Issue</Text>

        <TouchableOpacity
          style={styles.dropdown}
          onPress={() => setShowDropdown(true)}
        >
          <Text style={[
            styles.dropdownText,
            { color: form.issueType ? '#0F172A' : '#888' }
          ]}>
            {form.issueType || 'Select your issue'}
          </Text>
          <Ionicons name="chevron-down" size={20} color="#14A800" />
        </TouchableOpacity>

        {/* Dropdown Modal */}
        <Modal visible={showDropdown} transparent animationType="fade">
          <Pressable style={styles.modalOverlay} onPress={() => setShowDropdown(false)}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Select Issue</Text>

              {issueOptions.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.optionItem}
                  onPress={() => handleSelectIssue(item)}
                >
                  <Text style={styles.optionText}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Pressable>
        </Modal>

        {/* Message */}
        <Text style={styles.label}>Message</Text>
        <TextInput
          style={styles.textArea}
          placeholder="Explain your issue..."
          multiline={true}
          numberOfLines={4}
          returnKeyType="done"
          onSubmitEditing={() => Keyboard.dismiss()}
          value={form.message}
          onChangeText={(text) => setForm({ ...form, message: text })}
        />


        {/* Submit */}
        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.disabledButton]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Ionicons name="send-outline" color="#fff" size={18} />
          <Text style={styles.submitText}>
            {submitting ? 'Sending...' : 'Submit Issue'}
          </Text>
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
};

export default HelpSupportScreen;

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#F4F7FA',
    padding: 16,
  },

  headerTitle: {
    fontSize: 35,
    fontWeight: '700',
    color: '#14A800',
    marginBottom: 4,
    marginTop: 35,
    textAlign: 'center',
  },

  subtitle: {
    color: '#64748B',
    marginBottom: 20,
    marginTop: 10,
    textAlign: 'center',
  },

  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },

  row: {
    flexDirection: 'row',
    gap: 10,
  },

  inputBlock: {
    flex: 1,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
    color: '#0F172A',
  },

  input: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#F9FAFB',
  },

  dropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#F9FAFB',
  },

  dropdownText: {
    fontSize: 14,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  modalBox: {
    width: '85%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
  },

  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    color: '#14A800',
  },

  optionItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },

  optionText: {
    fontSize: 14,
    color: '#0F172A',
  },

  textArea: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#F9FAFB',
    minHeight: 100,
    marginTop: 6,
  },

  submitButton: {
    backgroundColor: '#14A800',
    marginTop: 22,
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    alignItems: 'center',
  },

  submitText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  disabledButton: {
    opacity: 0.7,
  },
});
