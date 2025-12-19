import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import VendorDashboardScreen from '../screens/vendor/DashboardScreen';
import MenuManagementScreen from '../screens/vendor/MenuManagementScreen';
import AddEditMenuItemScreen from '../screens/vendor/AddEditMenuItemScreen';
import OrderManagementScreen from '../screens/vendor/OrderManagementScreen';
import OrderDetailScreen from '../screens/vendor/OrderDetailScreen';
import VendorLiveTrackingScreen from '../screens/vendor/LiveTrackingScreen';
import VendorProfileScreen from '../screens/vendor/ProfileScreen';
import OffersManagementScreen from '../screens/vendor/OffersManagementScreen';
import AddEditOfferScreen from '../screens/vendor/AddEditOfferScreen';
import NearbyDeliveryPartnersScreen from '../screens/vendor/NearbyDeliveryPartnersScreen';
import VendorReservationsScreen from '../screens/vendor/ReservationsScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const MenuStack = () => (
  <Stack.Navigator>
    <Stack.Screen name="MenuMain" component={MenuManagementScreen} options={{ headerShown: false }} />
    <Stack.Screen name="AddEditMenuItem" component={AddEditMenuItemScreen} />
  </Stack.Navigator>
);

const OrdersStack = () => (
  <Stack.Navigator>
    <Stack.Screen name="OrdersMain" component={OrderManagementScreen} options={{ headerShown: false }} />
    <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
    <Stack.Screen
      name="LiveTracking"
      component={VendorLiveTrackingScreen}
      options={{ headerShown: false }}
    />
    <Stack.Screen name="NearbyDeliveryPartners" component={NearbyDeliveryPartnersScreen} />
  </Stack.Navigator>
);

const ProfileStack = () => (
  <Stack.Navigator>
    <Stack.Screen name="ProfileMain" component={VendorProfileScreen} options={{ headerShown: false }} />
    <Stack.Screen name="OffersManagement" component={OffersManagementScreen} options={{ headerShown: false }} />
    <Stack.Screen name="AddEditOffer" component={AddEditOfferScreen} options={{ headerShown: false }} />
  </Stack.Navigator>
);

const VendorNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Dashboard') {
            iconName = focused ? 'stats-chart' : 'stats-chart-outline';
          } else if (route.name === 'Menu') {
            iconName = focused ? 'restaurant' : 'restaurant-outline';
          } else if (route.name === 'Orders') {
            iconName = focused ? 'list' : 'list-outline';
          } else if (route.name === 'Reservations') {
            iconName = focused ? 'calendar' : 'calendar-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#14A800',
        tabBarInactiveTintColor: 'gray',
        headerShown: false,
      })}
    >
      <Tab.Screen name="Dashboard" component={VendorDashboardScreen} />
      <Tab.Screen name="Menu" component={MenuStack} />
      <Tab.Screen name="Orders" component={OrdersStack} />
      <Tab.Screen name="Reservations" component={VendorReservationsScreen} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
};

export default VendorNavigator;

