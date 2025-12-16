import React from 'react';
import {
  StatusBar,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const roles = [
  { id: 'user', name: 'Customer', icon: 'person', iconSize: 44 },
  { id: 'delivery', name: 'Delivery Partner', icon: 'bicycle', iconSize: 44 },
  // Vendor removed - vendors can only be created by admin
];

const RoleSelectionScreen = ({ navigation }) => {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fb" />
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.logo}>☕</Text>
          <Text style={styles.title}>Cafe App</Text>
          <Text style={styles.subtitle}>Select your role to register</Text>
        </View>

        <View style={styles.rolesContainer}>
          {roles.map((role) => (
            <TouchableOpacity
              key={role.id}
              style={styles.roleCard}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Register', { role: role.id })}
            >
              <View style={styles.iconWrapper}>
                <Ionicons name={role.icon} size={role.iconSize} color="#14A800" />
              </View>
              <Text style={styles.roleName}>{role.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.loginLink}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.loginLinkText}>
            Already have an account? <Text style={styles.loginLinkHighlight}>Login</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.adminLink}
          onPress={() => navigation.navigate('Login', { role: 'admin' })}
        >
          <Text style={styles.adminLinkText}>Admin? Login with your credentials</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8f9fb',
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 56,
    paddingBottom: 32,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    fontSize: 56,
    marginBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 15,
    color: '#667085',
    marginTop: 6,
  },
  rolesContainer: {
    gap: 16,
  },
  roleCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e4e7ec',
    paddingVertical: 20,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.04,
    shadowRadius: 24,
    elevation: 4,
  },
  iconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#ecfdf3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  roleName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  loginLink: {
    marginTop: 32,
    alignItems: 'center',
  },
  loginLinkText: {
    color: '#475467',
    fontSize: 15,
  },
  loginLinkHighlight: {
    color: '#14A800',
    fontWeight: '700',
  },
  adminLink: {
    marginTop: 12,
    alignItems: 'center',
  },
  adminLinkText: {
    fontSize: 14,
    color: '#14A800',
    fontWeight: '600',
  },
});

export default RoleSelectionScreen;

