import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

// ================================================================
// API configuration
// - Reads API base URL from env (EXPO_PUBLIC_API_BASE_URL or API_BASE_URL)
// - Falls back to LAN IP (default 192.168.1.15) for local development
// ================================================================

const ENV_PUBLIC_API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;
const ENV_API_BASE_URL = process.env.API_BASE_URL;
const ENV_LOCAL_IP = process.env.EXPO_PUBLIC_LOCAL_IP;

const API_PORT = '4000';
const DEFAULT_IP_ADDRESS = ENV_LOCAL_IP || '192.168.1.15';

const ensureApiPath = (url) => {
  if (!url) return null;
  const trimmed = url.trim();
  const hasProtocol = trimmed.startsWith('http://') || trimmed.startsWith('https://');
  const normalized = hasProtocol ? trimmed : `http://${trimmed}`;
  return normalized.replace(/\/+$/, '').endsWith('/api')
    ? normalized.replace(/\/+$/, '')
    : `${normalized.replace(/\/+$/, '')}/api`;
};

const BASE_URL =
  ensureApiPath(ENV_PUBLIC_API_BASE_URL) ||
  ensureApiPath(ENV_API_BASE_URL) ||
  `http://${DEFAULT_IP_ADDRESS}:${API_PORT}/api`;

let API_BASE_URL = BASE_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

if (__DEV__) {
  console.log('API Base URL initialized:', API_BASE_URL);
}

export const applyAuthorizationHeader = (token) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

api.interceptors.request.use(
  async (config) => {
    // Keep axios instance aligned with resolved base URL
    if (config.baseURL !== API_BASE_URL) {
      config.baseURL = API_BASE_URL;
    }

    try {
      const token = await SecureStore.getItemAsync('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      console.warn('Could not get token:', e);
    }

    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    if (__DEV__) {
      const fullUrl = `${config.baseURL || ''}${config.url || ''}`;
      console.log(`[API] ${config.method?.toUpperCase()} ${fullUrl}`);
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (__DEV__) {
      if (error.request && !error.response) {
        console.error('Network Error:', {
          message: error.message,
          baseURL: error.config?.baseURL,
          url: error.config?.url,
          hint: 'Check if backend server is running and IP address is correct',
        });
      } else if (error.response) {
        console.error('API Error:', {
          status: error.response.status,
          message: error.response.data?.message,
          url: error.config?.url,
        });
      }
    }

    if (error.response?.status === 401) {
      try {
        await SecureStore.deleteItemAsync('token');
        await SecureStore.deleteItemAsync('user');
      } catch (e) {
        console.warn('Could not clear auth data:', e);
      }
    }

    if (!error.response && error.request) {
      const baseURL = error.config?.baseURL || API_BASE_URL;
      error.message = `Network error: Cannot connect to server at ${baseURL}. Please check:
1) Backend server is running on port ${API_PORT}
2) Your computer's IP address is correct
3) Phone and computer are on the same WiFi network
4) Firewall is not blocking the connection`;
    }

    return Promise.reject(error);
  }
);

export const setApiBaseURL = (newUrl) => {
  const normalizedUrl = ensureApiPath(newUrl);
  if (normalizedUrl) {
    API_BASE_URL = normalizedUrl;
    api.defaults.baseURL = normalizedUrl;
    if (__DEV__) {
      console.log('API Base URL updated to:', normalizedUrl);
    }
    return true;
  }
  return false;
};

export const getApiBaseURL = () => API_BASE_URL;

export default api;
   