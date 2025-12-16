import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../config/api';

export const fetchDeliveryProfile = createAsyncThunk(
  'delivery/fetchProfile',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/delivery/profile');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to load profile');
    }
  }
);

export const updateDeliveryProfile = createAsyncThunk(
  'delivery/updateProfile',
  async (formData, { rejectWithValue }) => {
    try {
      const response = await api.patch('/delivery/profile', formData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update profile');
    }
  }
);

export const fetchPickupRequests = createAsyncThunk(
  'delivery/fetchPickupRequests',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/delivery/pickup-requests');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to load requests');
    }
  }
);

export const respondPickupRequest = createAsyncThunk(
  'delivery/respondPickupRequest',
  async ({ requestId, action }, { rejectWithValue }) => {
    try {
      const response = await api.patch(`/delivery/pickup-requests/${requestId}/respond`, { action });
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update request');
    }
  }
);

export const updateDeliveryLocation = createAsyncThunk(
  'delivery/updateLocation',
  async ({ latitude, longitude, isAvailable }, { rejectWithValue }) => {
    try {
      const response = await api.post('/delivery/location', {
        latitude,
        longitude,
        isAvailable,
      });
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update location');
    }
  }
);

const initialState = {
  profile: null,
  pickupRequests: [],
  loadingProfile: false,
  loadingRequests: false,
  updatingProfile: false,
  responding: false,
  lastLocation: null,
  error: null,
};

const deliverySlice = createSlice({
  name: 'delivery',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDeliveryProfile.pending, (state) => {
        state.loadingProfile = true;
        state.error = null;
      })
      .addCase(fetchDeliveryProfile.fulfilled, (state, action) => {
        state.loadingProfile = false;
        state.profile = action.payload;
      })
      .addCase(fetchDeliveryProfile.rejected, (state, action) => {
        state.loadingProfile = false;
        state.error = action.payload;
      })
      .addCase(updateDeliveryProfile.pending, (state) => {
        state.updatingProfile = true;
        state.error = null;
      })
      .addCase(updateDeliveryProfile.fulfilled, (state, action) => {
        state.updatingProfile = false;
        state.profile = action.payload;
      })
      .addCase(updateDeliveryProfile.rejected, (state, action) => {
        state.updatingProfile = false;
        state.error = action.payload;
      })
      .addCase(fetchPickupRequests.pending, (state) => {
        state.loadingRequests = true;
      })
      .addCase(fetchPickupRequests.fulfilled, (state, action) => {
        state.loadingRequests = false;
        state.pickupRequests = action.payload;
      })
      .addCase(fetchPickupRequests.rejected, (state, action) => {
        state.loadingRequests = false;
        state.error = action.payload;
      })
      .addCase(respondPickupRequest.pending, (state) => {
        state.responding = true;
      })
      .addCase(respondPickupRequest.fulfilled, (state, action) => {
        state.responding = false;
        state.pickupRequests = state.pickupRequests.filter((req) => req._id !== action.payload._id);
      })
      .addCase(respondPickupRequest.rejected, (state, action) => {
        state.responding = false;
        state.error = action.payload;
      })
      .addCase(updateDeliveryLocation.fulfilled, (state, action) => {
        state.lastLocation = action.payload;
      });
  },
});

export default deliverySlice.reducer;


