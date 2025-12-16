import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api, { applyAuthorizationHeader } from '../../config/api';
import * as SecureStore from 'expo-secure-store';

// Async thunks
export const register = createAsyncThunk(
  'auth/register',
  async (userData, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/register', userData);
      // Don't auto-login after registration - user needs to verify email first
      return response.data;
    } catch (error) {
      // Better error handling
      if (error.response) {
        // Server responded with error
        const message = error.response.data?.message || error.response.data?.errors?.[0]?.msg || 'Registration failed';
        return rejectWithValue(message);
      } else if (error.request) {
        // Request made but no response (network error)
        return rejectWithValue('Network error. Please check if the server is running and API URL is correct.');
      } else {
        // Something else happened
        return rejectWithValue(error.message || 'Registration failed');
      }
    }
  }
);

export const login = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/login', credentials);
      await SecureStore.setItemAsync('token', response.data.token);
      await SecureStore.setItemAsync('user', JSON.stringify(response.data.user));
      applyAuthorizationHeader(response.data.token);
      return response.data;
    } catch (error) {
      // Better error handling
      if (error.response) {
        // Server responded with error
        const message = error.response.data?.message || error.response.data?.errors?.[0]?.msg || 'Login failed';
        return rejectWithValue(message);
      } else if (error.request) {
        // Request made but no response (network error)
        return rejectWithValue('Network error. Please check if the server is running and API URL is correct.');
      } else {
        // Something else happened
        return rejectWithValue(error.message || 'Login failed');
      }
    }
  }
);

export const getMe = createAsyncThunk(
  'auth/getMe',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/auth/me');
      return response.data.user;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to get user');
    }
  }
);

export const logout = createAsyncThunk(
  'auth/logout',
  async () => {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('user');
    applyAuthorizationHeader(null);
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: null,
    isAuthenticated: false,
    loading: false,
    error: null,
    initialized: false,
  },
  reducers: {
    setCredentials: (state, action) => {
      // Ensure _id is set (map id to _id if needed)
      const userData = action.payload.user;
      if (userData && !userData._id && userData.id) {
        userData._id = userData.id;
      }
      state.user = userData;
      state.token = action.payload.token;
      state.isAuthenticated = true;
      state.initialized = true;
    },
    clearError: (state) => {
      state.error = null;
    },
    setAuthReady: (state, action) => {
      state.initialized = action.payload ?? true;
    },
  },
  extraReducers: (builder) => {
    builder
      // Register
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, action) => {
        state.loading = false;
        // Don't set authenticated - user needs to verify email first
        state.error = null;
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Login
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        // Ensure _id is set (map id to _id if needed)
        const userData = action.payload.user;
        if (userData && !userData._id && userData.id) {
          userData._id = userData.id;
        }
        state.user = userData;
        state.token = action.payload.token;
        state.isAuthenticated = true;
        state.initialized = true;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Get Me
      .addCase(getMe.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getMe.fulfilled, (state, action) => {
        state.loading = false;
        // Ensure _id is set (map id to _id if needed)
        const userData = action.payload;
        if (userData && !userData._id && userData.id) {
          userData._id = userData.id;
        }
        state.user = userData;
        state.isAuthenticated = true;
        state.initialized = true;
        state.error = null;
      })
      .addCase(getMe.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        // Don't clear user or auth state on getMe failure - might be network issue
        // Keep existing user data if available
      })
      // Logout
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.initialized = true;
      });
  },
});

export const { setCredentials, clearError, setAuthReady } = authSlice.actions;
export default authSlice.reducer;

