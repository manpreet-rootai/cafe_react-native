import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import AdminDashboardScreen from '../screens/admin/DashboardScreen';
import UserManagementScreen from '../screens/admin/UserManagementScreen';
import UserDetailScreen from '../screens/admin/UserDetailScreen';
import VendorManagementScreen from '../screens/admin/VendorManagementScreen';
import AnalyticsScreen from '../screens/admin/AnalyticsScreen';
import OffersScreen from '../screens/admin/OffersScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const UsersStack = () => (
  <Stack.Navigator>
    <Stack.Screen name="UsersMain" component={UserManagementScreen} options={{ headerShown: false }} />
    <Stack.Screen name="UserDetails" component={UserDetailScreen} options={{ headerShown: false }} />
  </Stack.Navigator>
);

const VendorsStack = () => (
  <Stack.Navigator>
    <Stack.Screen name="VendorsMain" component={VendorManagementScreen} options={{ headerShown: false }} />
  </Stack.Navigator>
);

const AdminNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Dashboard') {
            iconName = focused ? 'stats-chart' : 'stats-chart-outline';
          } else if (route.name === 'Users') {
            iconName = focused ? 'people' : 'people-outline';
          } else if (route.name === 'Vendors') {
            iconName = focused ? 'storefront' : 'storefront-outline';
          } else if (route.name === 'Analytics') {
            iconName = focused ? 'analytics' : 'analytics-outline';
          } else if (route.name === 'Offers') {
            iconName = focused ? 'pricetag' : 'pricetag-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#14A800',
        tabBarInactiveTintColor: 'gray',
        headerShown: false,
      })}
    >
      <Tab.Screen name="Dashboard" component={AdminDashboardScreen} />
      <Tab.Screen name="Users" component={UsersStack} />
      <Tab.Screen name="Vendors" component={VendorsStack} />
      <Tab.Screen name="Analytics" component={AnalyticsScreen} />
      <Tab.Screen name="Offers" component={OffersScreen} />
    </Tab.Navigator>
  );
};

export default AdminNavigator;

