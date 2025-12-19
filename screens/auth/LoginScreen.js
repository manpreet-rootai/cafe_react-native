import React, { useState, useMemo } from 'react';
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
import { login } from '../../redux/slices/authSlice';
import { Ionicons } from '@expo/vector-icons';
import AdaptiveKeyboardView from '../../components/AdaptiveKeyboardView';

const normalizeRole = (role) => {
  if (role === 'user') return 'customer';
  if (role === 'delivery') return 'delivery_partner';
  return role;
};

const roleLabels = {
  customer: 'Customer',
  vendor: 'Vendor',
  delivery_partner: 'Delivery Partner',
};

const LoginScreen = ({ navigation, route }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const initialRole = useMemo(() => normalizeRole(route?.params?.role) || 'customer', [route?.params?.role]);
  const [selectedRole] = useState(initialRole);
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.auth);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    try {
      await dispatch(login({ email, password, role: normalizeRole(selectedRole) })).unwrap();
    } catch (err) {
      const errorMessage = err || 'Login failed';
      if (errorMessage.includes('verify')) {
        Alert.alert('Email Not Verified', errorMessage, [
          { text: 'Verify Now', onPress: () => navigation.navigate('EmailVerification', { email }) },
          { text: 'Cancel', style: 'cancel' },
        ]);
      } else {
        Alert.alert('Login Failed', errorMessage);
      }
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <AdaptiveKeyboardView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 40}
      >
          <View style={styles.header}>
            <Text style={styles.logo}>☕</Text>
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>Login to your account</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login', { role: 'admin' })}>
              <Text style={styles.helperText}>Admin? Login with your credentials</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#b0b8c4"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor="#b0b8c4"
                secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
              <TouchableOpacity style={styles.eyeButton} onPress={() => setShowPassword((prev) => !prev)}>
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#14A800" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              <Text style={styles.buttonText}>{loading ? 'Logging in...' : 'Login'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword')}
              style={styles.secondaryLink}
            >
              <Text style={styles.secondaryLinkText}>Forgot Password?</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register', { role: selectedRole })}>
              <Text style={styles.footerLink}> Register</Text>
            </TouchableOpacity>
          </View>
      </AdaptiveKeyboardView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 40,
    justifyContent: 'flex-start',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    fontSize: 60,
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 16,
    color: '#667085',
    marginTop: 6,
  },
  helperText: {
    fontSize: 13,
    color: '#14A800',
    marginTop: 12,
    fontWeight: '600',
  },
  form: {
    marginTop: 12,
    gap: 16,
  },
  inputWrapper: {
    position: 'relative',
  },
  input: {
    height: 52,
    borderRadius: 16,
    backgroundColor: '#f5f7fb',
    paddingHorizontal: 18,
    paddingRight: 50,
    fontSize: 16,
    color: '#111827',
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    top: 16,
    padding: 6,
  },
  button: {
    backgroundColor: '#14A800',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryLink: {
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryLinkText: {
    color: '#14A800',
    fontWeight: '600',
  },
  footer: {
    marginTop: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    color: '#475467',
    fontSize: 14,
  },
  footerLink: {
    color: '#14A800',
    fontWeight: '700',
    fontSize: 14,
  },
});

export default LoginScreen;

