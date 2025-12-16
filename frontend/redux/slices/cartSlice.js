import { createSlice } from '@reduxjs/toolkit';

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    vendorId: null,
  },
  reducers: {
    addToCart: (state, action) => {
      const { menuItem, quantity } = action.payload;
      const existingItem = state.items.find(
        (item) => item.menuItemId === menuItem._id
      );

      if (existingItem) {
        existingItem.quantity += quantity;
      } else {
        state.items.push({
          menuItemId: menuItem._id,
          name: menuItem.name,
          price: menuItem.price,
          image: menuItem.image || menuItem.imageUrl,
          quantity,
        });
      }

      // Set vendor if not set
      if (!state.vendorId) {
          state.vendorId = menuItem.vendorId?._id || menuItem.vendorId;
      }
    },
    removeFromCart: (state, action) => {
      state.items = state.items.filter(
        (item) => item.menuItemId !== action.payload
      );
      if (state.items.length === 0) {
        state.vendorId = null;
      }
    },
    updateQuantity: (state, action) => {
      const { menuItemId, quantity } = action.payload;
      const item = state.items.find((item) => item.menuItemId === menuItemId);
      if (item) {
        if (quantity <= 0) {
          state.items = state.items.filter((item) => item.menuItemId !== menuItemId);
        } else {
          item.quantity = quantity;
        }
      }
      if (state.items.length === 0) {
        state.vendorId = null;
      }
    },
    clearCart: (state) => {
      state.items = [];
      state.vendorId = null;
    },
    setCartFromOrder: (state, action) => {
      const { items = [], vendorId } = action.payload || {};
      state.items = items.map((item) => ({
        menuItemId: item.menuItemId?._id || item.menuItemId,
        name: item.name,
        price: item.price,
        image: item.image || item.menuItemId?.image || item.menuItemId?.imageUrl || '',
        quantity: item.quantity,
      }));
      state.vendorId = vendorId || null;
    },
  },
});

export const { addToCart, removeFromCart, updateQuantity, clearCart, setCartFromOrder } = cartSlice.actions;

export const selectCartTotal = (state) => {
  return state.cart.items.reduce((total, item) => total + item.price * item.quantity, 0);
};

export const selectCartItemsCount = (state) => {
  return state.cart.items.reduce((count, item) => count + item.quantity, 0);
};

export default cartSlice.reducer;

