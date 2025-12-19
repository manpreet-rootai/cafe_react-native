import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useSelector, useDispatch } from 'react-redux';
import { setCredentials, setAuthReady } from '../redux/slices/authSlice';
import { applyAuthorizationHeader } from '../config/api';

// Lazy load SecureStore to avoid early native module access
let SecureStore = null;
try {
  SecureStore = require('expo-secure-store');
} catch (error) {
  console.warn('SecureStore not available:', error);
}

import AuthNavigator from './AuthNavigator';
import UserNavigator from './UserNavigator';
import VendorNavigator from './VendorNavigator';
import DeliveryNavigator from './DeliveryNavigator';
import AdminNavigator from './AdminNavigator';
import SplashScreen from '../screens/common/SplashScreen';
import HelpSupportScreen from '../screens/user/HelpSupportScreen';


const Stack = createStackNavigator();

const AppNavigator = () => {
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      // Wait a bit for native modules to be ready
      await new Promise(resolve => setTimeout(resolve, 100));
      
      if (SecureStore && SecureStore.getItemAsync) {
        const token = await SecureStore.getItemAsync('token');
        const userStr = await SecureStore.getItemAsync('user');
        
        if (token && userStr) {
          applyAuthorizationHeader(token);
          const user = JSON.parse(userStr);
          // Ensure _id is set (map id to _id if needed)
          if (user && !user._id && user.id) {
            user._id = user.id;
          }
          dispatch(setCredentials({ token, user }));
          
          // Fetch fresh user data from server to ensure it's up to date
          try {
            const { getMe } = require('../redux/slices/authSlice');
            await dispatch(getMe());
          } catch (error) {
            console.warn('Failed to fetch user data, using cached data:', error);
          }
        }
      }
    } catch (error) {
      console.error('Error checking auth:', error);
    } finally {
      dispatch(setAuthReady(true));
      setLoading(false);
    }
  };

  if (loading) {
    return <SplashScreen />;
  }

  const getRoleNavigator = () => {
    if (!isAuthenticated || !user) {
      return <Stack.Screen name="Auth" component={AuthNavigator} />;
    }

    // Handle both old and new role names for backward compatibility
    const role = user.role;
    
    if (role === 'customer' || role === 'user') {
      return <Stack.Screen name="User" component={UserNavigator} />;
    } else if (role === 'vendor') {
      return <Stack.Screen name="Vendor" component={VendorNavigator} />;
    } else if (role === 'delivery_partner' || role === 'delivery') {
      return <Stack.Screen name="Delivery" component={DeliveryNavigator} />;
    } else if (role === 'admin') {
      return <Stack.Screen name="Admin" component={AdminNavigator} />;
    } else {
      return <Stack.Screen name="Auth" component={AuthNavigator} />;
    }
  };

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {getRoleNavigator()}
        <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />

      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;

