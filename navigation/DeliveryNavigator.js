import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import DeliveryOrdersScreen from '../screens/delivery/OrdersScreen';
import DeliveryOrderDetailScreen from '../screens/delivery/OrderDetailScreen';
import DriverTrackingScreen from '../screens/delivery/DriverTrackingScreen';
import DeliveryChatScreen from '../screens/delivery/ChatScreen';
import DeliveryProfileScreen from '../screens/delivery/ProfileScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const OrdersStack = () => (
  <Stack.Navigator>
    <Stack.Screen name="OrdersMain" component={DeliveryOrdersScreen} options={{ headerShown: false }} />
    <Stack.Screen name="OrderDetail" component={DeliveryOrderDetailScreen} />
    <Stack.Screen 
      name="DriverTracking" 
      component={DriverTrackingScreen} 
      options={{ 
        headerShown: false,
        title: 'Track Delivery'
      }} 
    />
    <Stack.Screen name="Chat" component={DeliveryChatScreen} options={{ headerShown: false }} />
  </Stack.Navigator>
);

const DeliveryNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Orders') {
            iconName = focused ? 'bicycle' : 'bicycle-outline';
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
      <Tab.Screen name="Orders" component={OrdersStack} />
      <Tab.Screen name="Profile" component={DeliveryProfileScreen} />
    </Tab.Navigator>
  );
};

export default DeliveryNavigator;

