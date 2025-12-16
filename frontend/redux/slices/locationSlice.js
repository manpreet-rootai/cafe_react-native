import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SELECTED_ADDRESS_KEY = '@cafe/location/selected';
const RECENT_SEARCHES_KEY = '@cafe/location/recent';

const sanitizeHistoryEntry = (entry) => {
  if (!entry) return null;
  return {
    id: entry.id || `${entry.latitude},${entry.longitude}`,
    displayName: entry.displayName || entry.fullAddress || '',
    fullAddress: entry.fullAddress || entry.displayName || '',
    area: entry.area || '',
    city: entry.city || '',
    state: entry.state || '',
    pincode: entry.pincode || '',
    country: entry.country || 'India',
    latitude: Number(entry.latitude),
    longitude: Number(entry.longitude),
    landmark: entry.landmark || '',
    type: entry.type || 'unknown',
    source: entry.source || 'manual',
  };
};

export const hydrateLocation = createAsyncThunk('location/hydrate', async () => {
  const [selectedRaw, recentsRaw] = await Promise.all([
    AsyncStorage.getItem(SELECTED_ADDRESS_KEY),
    AsyncStorage.getItem(RECENT_SEARCHES_KEY),
  ]);

  return {
    selectedAddress: selectedRaw ? sanitizeHistoryEntry(JSON.parse(selectedRaw)) : null,
    recentSearches: recentsRaw
      ? JSON.parse(recentsRaw)
          .map(sanitizeHistoryEntry)
          .filter(Boolean)
      : [],
  };
});

export const persistSelectedAddress = createAsyncThunk(
  'location/persistSelectedAddress',
  async (address, { getState }) => {
    if (!address) {
      await AsyncStorage.removeItem(SELECTED_ADDRESS_KEY);
      return {
        selectedAddress: null,
        recentSearches: [],
      };
    }

    const safeAddress = sanitizeHistoryEntry(address);
    await AsyncStorage.setItem(SELECTED_ADDRESS_KEY, JSON.stringify(safeAddress));

    const { location } = getState();
    const existing = location?.recentSearches || [];
    const filtered = existing.filter((item) => item.id !== safeAddress.id);
    const updatedHistory = [safeAddress, ...filtered].slice(0, 5);
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updatedHistory));

    return {
      selectedAddress: safeAddress,
      recentSearches: updatedHistory,
    };
  }
);

const initialState = {
  selectedAddress: null,
  recentSearches: [],
  loading: false,
  error: null,
};

const locationSlice = createSlice({
  name: 'location',
  initialState,
  reducers: {
    clearSelectedAddress: (state) => {
      state.selectedAddress = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateLocation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(hydrateLocation.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedAddress = action.payload.selectedAddress;
        state.recentSearches = action.payload.recentSearches;
      })
      .addCase(hydrateLocation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error?.message || 'Failed to load saved location';
      })
      .addCase(persistSelectedAddress.pending, (state) => {
        state.error = null;
      })
      .addCase(persistSelectedAddress.fulfilled, (state, action) => {
        state.selectedAddress = action.payload.selectedAddress;
        state.recentSearches = action.payload.recentSearches;
      })
      .addCase(persistSelectedAddress.rejected, (state, action) => {
        state.error = action.error?.message || 'Failed to save location';
      });
  },
});

export const { clearSelectedAddress } = locationSlice.actions;
export default locationSlice.reducer;

