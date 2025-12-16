import React, { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { store } from './redux/store';
import AppNavigator from './navigation/AppNavigator';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';

// Delay native module imports until after app initialization
let StatusBar = null;
let Notifications = null;

// Lazy load native modules
const loadNativeModules = () => {
  if (!StatusBar) {
    StatusBar = require('expo-status-bar').StatusBar;
  }

  if (!Notifications) {
    try {
      Notifications = require('expo-notifications');
      if (Notifications?.setNotificationHandler) {
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: true,
          }),
        });
      }
    } catch (error) {
      console.warn('Notifications module not available:', error);
    }
  }
};

export default function App() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Wait for native modules to be ready
    let cancelled = false;

    const prepare = async () => {
      try {
        if (!StatusBar) {
          loadNativeModules();
        }
        setIsReady(true);

        if (Notifications?.requestPermissionsAsync) {
          const { status } = await Notifications.requestPermissionsAsync();
          if (status !== 'granted') {
            console.log('Notification permissions not granted');
          }
        }
      } catch (error) {
        console.warn('Native module init error:', error);
        setIsReady(true);
      }
    };

    prepare();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  return (
    <Provider store={store}>
      {StatusBar && <StatusBar style="auto" />}
      <AppNavigator />
    </Provider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});

