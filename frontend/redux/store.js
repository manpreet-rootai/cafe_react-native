import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import menuReducer from './slices/menuSlice';
import cartReducer from './slices/cartSlice';
import orderReducer from './slices/orderSlice';
import deliveryReducer from './slices/deliverySlice';
import locationReducer, { hydrateLocation } from './slices/locationSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    menu: menuReducer,
    cart: cartReducer,
    orders: orderReducer,
    delivery: deliveryReducer,
    location: locationReducer,
  },
});

store.dispatch(hydrateLocation());

