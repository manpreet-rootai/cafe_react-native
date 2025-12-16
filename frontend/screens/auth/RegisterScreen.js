import React, { useMemo, useState } from 'react';
import {
  StatusBar,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { register } from '../../redux/slices/authSlice';
import { Ionicons } from '@expo/vector-icons';
import AdaptiveKeyboardView from '../../components/AdaptiveKeyboardView';

const normalizeRole = (role) => {
  if (role === 'user') return 'customer';
  if (role === 'delivery') return 'delivery_partner';
  return role;
};

const roleLabels = {
  customer: 'Customer',
  delivery_partner: 'Delivery Partner',
  // Vendor removed - vendors can only be created by admin
};

const RegisterScreen = ({ navigation, route }) => {
  const incomingRole = route?.params?.role || 'customer';
  const normalizedRole = normalizeRole(incomingRole);
  // Block vendor registration - vendors can only be created by admin
  const safeRole = normalizedRole === 'admin' || normalizedRole === 'vendor' ? 'customer' : normalizedRole;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    address: '',
    role: safeRole,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);

  const handleRegister = async () => {
    if (!formData.name || !formData.email || !formData.password || !formData.confirmPassword) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    try {
      const result = await dispatch(
        register({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          phone: formData.phone,
          address: formData.address,
        })
      ).unwrap();

      if (result.success) {
        if (result.user?.isEmailVerified) {
          Alert.alert('Success', result.message || 'Registration successful! You can now login.', [
            { text: 'OK', onPress: () => navigation.navigate('Login') },
          ]);
        } else {
          Alert.alert('Success', result.message || 'Registration successful! Please verify your email.', [
            { text: 'OK', onPress: () => navigation.navigate('EmailVerification', { email: formData.email }) },
          ]);
        }
      }
    } catch (err) {
      Alert.alert('Registration Failed', err || 'An error occurred during registration');
    }
  };

  const roleLabel = useMemo(() => roleLabels[formData.role] || 'Customer', [formData.role]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fb" />
      <AdaptiveKeyboardView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 40}
      >
          <View style={styles.card}>
            <Text style={styles.logo}>☕</Text>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join Cafe App and start your journey</Text>

            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{`Creating account as ${roleLabel}`}</Text>
              <TouchableOpacity onPress={() => navigation.navigate('RoleSelection')}>
                <Text style={styles.roleBadgeLink}>Change</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.form}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Enter your name"
                placeholderTextColor="#98A2B3"
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
              />
              </View>

              <Text style={styles.inputLabel}>Email</Text>
              <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="#98A2B3"
                value={formData.email}
                onChangeText={(text) => setFormData({ ...formData, email: text })}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
              </View>

              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Create a password"
                placeholderTextColor="#98A2B3"
                value={formData.password}
                onChangeText={(text) => setFormData({ ...formData, password: text })}
                  secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
                <TouchableOpacity style={styles.eyeButton} onPress={() => setShowPassword((prev) => !prev)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#14A800"
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Confirm Password</Text>
              <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Re-enter password"
                placeholderTextColor="#98A2B3"
                value={formData.confirmPassword}
                onChangeText={(text) => setFormData({ ...formData, confirmPassword: text })}
                  secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowConfirmPassword((prev) => !prev)}
              >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#14A800"
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Phone (optional)</Text>
              <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Phone number"
                placeholderTextColor="#98A2B3"
                value={formData.phone}
                onChangeText={(text) => setFormData({ ...formData, phone: text })}
                keyboardType="phone-pad"
              />
              </View>

              <Text style={styles.inputLabel}>Address (optional)</Text>
              <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                placeholder="Delivery address"
                placeholderTextColor="#98A2B3"
                value={formData.address}
                onChangeText={(text) => setFormData({ ...formData, address: text })}
                multiline
                numberOfLines={3}
              />
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleRegister}
                disabled={loading}
              >
                <Text style={styles.buttonText}>{loading ? 'Registering...' : 'Register'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login', { role: formData.role })}>
              <Text style={styles.footerLink}> Login</Text>
            </TouchableOpacity>
          </View>
      </AdaptiveKeyboardView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8f9fb',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 32,
    shadowColor: '#1a1f36',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 8,
  },
  logo: {
    fontSize: 48,
    textAlign: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    color: '#111827',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    color: '#667085',
    marginTop: 6,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 24,
  },
  roleBadgeText: {
    color: '#344054',
    fontWeight: '600',
    flex: 1,
  },
  roleBadgeLink: {
    color: '#14A800',
    fontWeight: '700',
    marginLeft: 12,
  },
  form: {
    marginTop: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475467',
    marginBottom: 8,
  },
  inputWrapper: {
    position: 'relative',
    marginBottom: 16,
  },
  input: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#f2f4f7',
    paddingHorizontal: 16,
    color: '#101828',
  },
  eyeButton: {
    position: 'absolute',
    right: 14,
    top: 14,
    padding: 4,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  button: {
    backgroundColor: '#14A800',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  errorText: {
    color: '#d92d20',
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  footerText: {
    color: '#475467',
  },
  footerLink: {
    color: '#14A800',
    fontWeight: '700',
  },
});

export default RegisterScreen;

