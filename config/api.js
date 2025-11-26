import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================
// API CONFIGURATION FOR MOBILE DEVICES
// ============================================
// IMPORTANT: For physical devices, you MUST use your computer's IP address
// 
// To find your IP address:
// - Windows: Open CMD and run: ipconfig (look for "IPv4 Address" under your active network adapter)
// - Mac/Linux: Open Terminal and run: ifconfig or ip addr (look for inet address)
// 
// Common IP addresses:
// - Android Emulator: http://10.0.2.2:4000/api
// - iOS Simulator: http://localhost:4000/api
// - Physical Device: http://YOUR_COMPUTER_IP:4000/api (e.g., http://192.168.1.100:4000/api)
//
// You can set a custom IP by storing it in AsyncStorage with key 'API_BASE_URL'
// ============================================

// Default IP addresses - CHANGE THIS TO YOUR COMPUTER'S IP ADDRESS FOR PHYSICAL DEVICES
// Auto-detected IP: 192.168.1.6 (update if your IP changes)
const DEFAULT_IP_ADDRESS = '192.168.1.6'; // ⚠️ CHANGE THIS TO YOUR COMPUTER'S IP
const API_PORT = '4000';

const getBaseURL = async () => {
  // Check if custom URL is stored
  try {
    const customUrl = await AsyncStorage.getItem('API_BASE_URL');
    if (customUrl) {
      console.log('Using custom API URL:', customUrl);
      return customUrl;
    }
  } catch (e) {
    console.warn('Could not read custom API URL:', e);
  }

  // Check environment variable
  if (process.env.API_BASE_URL) {
    return process.env.API_BASE_URL;
  }

  // Default based on platform
  if (Platform.OS === 'android') {
    // For Android emulator, use 10.0.2.2
    // For physical Android device, use your computer's IP address
    // You can detect if it's an emulator, but for simplicity, we'll use IP
    // Change DEFAULT_IP_ADDRESS above to your computer's IP for physical devices
    const isEmulator = Platform.constants?.systemName === 'Android' && 
                       Platform.constants?.model?.includes('sdk');
    
    if (isEmulator) {
      return `http://10.0.2.2:${API_PORT}/api`;
    } else {
      // Physical device - use computer's IP
      return `http://${DEFAULT_IP_ADDRESS}:${API_PORT}/api`;
    }
  } else if (Platform.OS === 'ios') {
    // iOS simulator can use localhost
    // Physical iOS device needs computer's IP
    const isSimulator = Platform.isPad || Platform.constants?.systemName === 'iOS';
    // For simplicity, we'll use IP for both (you can change this)
    return `http://${DEFAULT_IP_ADDRESS}:${API_PORT}/api`;
  }

  // Fallback - use IP address
  return `http://${DEFAULT_IP_ADDRESS}:${API_PORT}/api`;
};

// Create a promise-based base URL getter
let cachedBaseURL = null;
const getCachedBaseURL = async () => {
  if (!cachedBaseURL) {
    cachedBaseURL = await getBaseURL();
  }
  return cachedBaseURL;
};

// Initialize API base URL - use default IP for immediate use, will update async
let API_BASE_URL = `http://${DEFAULT_IP_ADDRESS}:${API_PORT}/api`;

// Initialize asynchronously
getCachedBaseURL().then(url => {
  API_BASE_URL = url;
  api.defaults.baseURL = url;
  if (__DEV__) {
    console.log('✅ API Base URL initialized:', API_BASE_URL);
  }
}).catch(err => {
  console.warn('Could not initialize custom API URL, using default:', err);
});

// Log API URL for debugging (only in development)
if (__DEV__) {
  console.log('🔧 Initial API Base URL:', API_BASE_URL);
  console.log('💡 To change IP address, update DEFAULT_IP_ADDRESS in frontend/config/api.js');
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout for mobile networks
});

// Add token to requests and update base URL dynamically
api.interceptors.request.use(
  async (config) => {
    // Update base URL if needed
    const currentBaseURL = await getCachedBaseURL();
    if (config.baseURL !== currentBaseURL) {
      config.baseURL = currentBaseURL;
    }

    // Add token
    try {
      const token = await SecureStore.getItemAsync('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      console.warn('Could not get token:', e);
    }

    // Handle FormData - don't set Content-Type for FormData, let React Native set it
    if (config.data instanceof FormData) {
      // Remove Content-Type header to let the browser/React Native set it with boundary
      delete config.headers['Content-Type'];
    }

    // Log request in development
    if (__DEV__) {
      console.log(`🌐 ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
      if (config.data instanceof FormData) {
        console.log('📤 Sending FormData');
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle response errors with better messaging
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Enhanced error logging
    if (__DEV__) {
      const isRestaurant404 =
        error.response?.status === 404 &&
        typeof error.config?.url === 'string' &&
        error.config.url.startsWith('/restaurants/');

      if (error.request && !error.response) {
        console.error('❌ Network Error:', {
          message: error.message,
          baseURL: error.config?.baseURL,
          url: error.config?.url,
          hint: 'Check if backend server is running and IP address is correct',
        });
      } else if (isRestaurant404) {
        console.info('ℹ️ Restaurant no longer available:', {
          url: error.config?.url,
          status: error.response?.status,
          message: error.response?.data?.message,
        });
      } else if (error.response) {
        console.error('❌ API Error:', {
          status: error.response.status,
          message: error.response.data?.message,
          url: error.config?.url,
        });
      }
    }

    // Handle 401 - Unauthorized
    if (error.response?.status === 401) {
      try {
        await SecureStore.deleteItemAsync('token');
        await SecureStore.deleteItemAsync('user');
      } catch (e) {
        console.warn('Could not clear auth data:', e);
      }
    }

    // Enhance network error messages
    if (!error.response && error.request) {
      const baseURL = error.config?.baseURL || API_BASE_URL;
      error.message = `Network error: Cannot connect to server at ${baseURL}. Please check:
1. Backend server is running on port 4000
2. Your computer's IP address is correct
3. Your phone and computer are on the same WiFi network
4. Firewall is not blocking the connection`;
    }

    return Promise.reject(error);
  }
);

// Export function to update API base URL
export const setApiBaseURL = async (newUrl) => {
  try {
    await AsyncStorage.setItem('API_BASE_URL', newUrl);
    cachedBaseURL = newUrl;
    api.defaults.baseURL = newUrl;
    console.log('✅ API Base URL updated to:', newUrl);
    return true;
  } catch (e) {
    console.error('Failed to update API URL:', e);
    return false;
  }
};

// Export function to get current API base URL
export const getApiBaseURL = () => {
  return getCachedBaseURL();
};

export default api;

