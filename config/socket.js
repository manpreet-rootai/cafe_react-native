import io from 'socket.io-client';
import { Platform } from 'react-native';

// Get base URL for socket connection (same as API)
// Use environment variable EXPO_PUBLIC_LOCAL_IP when testing on local devices.
// If running Android emulator use 10.0.2.2 automatically.
const DEFAULT_NGROK_URL = 'https://exotoxic-nongrounding-loree.ngrok-free.dev';
const DEFAULT_IP_ADDRESS = process.env.EXPO_PUBLIC_LOCAL_IP || '192.168.1.4';
const LEGACY_IPS = ['192.168.1.6'];
const API_PORT = '4000';

const replaceLegacyIP = (url) => {
  if (!url) return url;

  let normalized = url;
  LEGACY_IPS.forEach((legacyIp) => {
    if (legacyIp !== DEFAULT_IP_ADDRESS && normalized.includes(legacyIp)) {
      normalized = normalized.replace(legacyIp, DEFAULT_IP_ADDRESS);
    }
  });
  return normalized;
};

const normalizeBaseUrl = (url) => {
  if (!url) return url;
  let normalized = replaceLegacyIP(url);
  normalized = normalized.replace(/\/api\/?$/, '');
  normalized = normalized.replace(/\/$/, '');
  return normalized;
};

const getSocketURL = () => {
  // Prefer explicit ngrok/socket env vars so real devices work across networks.
  const envUrl =
    process.env.EXPO_PUBLIC_SOCKET_URL ||
    process.env.EXPO_PUBLIC_NGROK_URL ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    process.env.EXPO_PUBLIC_API_URL ||
    process.env.API_BASE_URL;

  if (envUrl) return normalizeBaseUrl(envUrl);

  // Default to ngrok unless explicitly opting into LAN sockets.
  const useLocal = process.env.EXPO_PUBLIC_USE_LOCAL_SOCKET === 'true';
  if (!useLocal) return DEFAULT_NGROK_URL;

  // Default based on platform
  if (Platform.OS === 'android') {
    const isEmulator = Platform.constants?.systemName === 'Android' && 
                       Platform.constants?.model?.includes('sdk');
    
    if (isEmulator) {
      return `http://10.0.2.2:${API_PORT}`;
    } else {
      return normalizeBaseUrl(`http://${DEFAULT_IP_ADDRESS}:${API_PORT}`);
    }
  } else if (Platform.OS === 'ios') {
    return normalizeBaseUrl(`http://${DEFAULT_IP_ADDRESS}:${API_PORT}`);
  }

  return normalizeBaseUrl(`http://${DEFAULT_IP_ADDRESS}:${API_PORT}`);
};

// Create socket instance
let socket = null;
let socketURL = null;

const shouldSendNgrokBypassHeader = (baseUrl) => {
  const url = (baseUrl || '').toLowerCase();
  return url.includes('ngrok');
};

export const initializeSocket = () => {
  if (socket?.connected) {
    console.log('✅ Socket already connected, reusing existing connection');
    return socket;
  }

  try {
    if (socket) {
      try {
        socket.removeAllListeners();
        socket.disconnect();
      } catch (_) {
        // best-effort cleanup
      }
      socket = null;
    }

    socketURL = getSocketURL();
    console.log('🔌 Initializing Socket.IO connection to:', socketURL);

    const extraHeaders = shouldSendNgrokBypassHeader(socketURL)
      ? { 'ngrok-skip-browser-warning': 'true' }
      : undefined;

    socket = io(socketURL, {
      path: process.env.EXPO_PUBLIC_SOCKET_PATH || '/socket.io',
      transports: ['polling'],
      upgrade: false,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity, // Keep trying to reconnect
      timeout: 20000,
      forceNew: true, // Avoid stale connections (especially with ngrok URL changes)
      multiplex: false,
      extraHeaders,
    });

    socket.on('connect', () => {
      console.log('✅ Socket.IO connected:', socketURL, 'Socket ID:', socket.id);
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Socket.IO disconnected. Reason:', reason);
      if (reason === 'io server disconnect') {
        // Server disconnected the socket, reconnect manually
        socket.connect();
      }
    });

    socket.on('connect_error', (error) => {
      console.error('❌ Socket.IO connection error:', error.message);
    });

    socket.on('reconnect', (attemptNumber) => {
      console.log('🔄 Socket.IO reconnected after', attemptNumber, 'attempts');
      // Emit reconnect event to server
      socket.emit('reconnect');
    });

    // Heartbeat mechanism
    let heartbeatInterval = null;
    socket.on('connect', () => {
      // Start heartbeat
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      heartbeatInterval = setInterval(() => {
        if (socket.connected) {
          socket.emit('ping');
        }
      }, 30000); // Ping every 30 seconds
      socket._heartbeatInterval = heartbeatInterval;
    });

    socket.on('pong', (data) => {
      // Server responded to ping
      console.log('💓 Heartbeat received:', data.timestamp);
    });

    socket.on('locationAcknowledged', (data) => {
      // Server acknowledged location update
      console.log('✅ Location acknowledged by server:', data.timestamp);
    });

    socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('🔄 Socket.IO reconnection attempt', attemptNumber);
    });

    socket.on('reconnect_error', (error) => {
      console.error('❌ Socket.IO reconnection error:', error.message);
    });

    socket.on('reconnect_failed', () => {
      console.error('❌ Socket.IO reconnection failed after all attempts');
    });

    return socket;
  } catch (error) {
    console.error('❌ Failed to initialize socket:', error);
    return null;
  }
};

export const getSocket = () => {
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    // Clear heartbeat interval
    if (socket._heartbeatInterval) {
      clearInterval(socket._heartbeatInterval);
      socket._heartbeatInterval = null;
    }
    try {
      socket.removeAllListeners();
    } catch (_) {
      // ignore
    }
    socket.disconnect();
    socket = null;
  }
};

export default {
  initializeSocket,
  getSocket,
  disconnectSocket,
};
