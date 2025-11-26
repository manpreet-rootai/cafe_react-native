import io from 'socket.io-client';
import { Platform } from 'react-native';

// Get base URL for socket connection (same as API)
const DEFAULT_IP_ADDRESS = '192.168.1.6'; // ⚠️ CHANGE THIS TO YOUR COMPUTER'S IP
const API_PORT = '4000';

const getSocketURL = () => {
  // Use same logic as API config
  if (process.env.API_BASE_URL) {
    return process.env.API_BASE_URL.replace('/api', '');
  }

  // Default based on platform
  if (Platform.OS === 'android') {
    const isEmulator = Platform.constants?.systemName === 'Android' && 
                       Platform.constants?.model?.includes('sdk');
    
    if (isEmulator) {
      return `http://10.0.2.2:${API_PORT}`;
    } else {
      return `http://${DEFAULT_IP_ADDRESS}:${API_PORT}`;
    }
  } else if (Platform.OS === 'ios') {
    return `http://${DEFAULT_IP_ADDRESS}:${API_PORT}`;
  }

  return `http://${DEFAULT_IP_ADDRESS}:${API_PORT}`;
};

// Create socket instance
let socket = null;
let socketURL = null;

export const initializeSocket = () => {
  if (socket?.connected) {
    console.log('✅ Socket already connected, reusing existing connection');
    return socket;
  }

  try {
    socketURL = getSocketURL();
    console.log('🔌 Initializing Socket.IO connection to:', socketURL);
    
    socket = io(socketURL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity, // Keep trying to reconnect
      timeout: 20000,
      forceNew: false, // Reuse connection if possible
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
    socket.disconnect();
    socket = null;
  }
};

export default {
  initializeSocket,
  getSocket,
  disconnectSocket,
};

