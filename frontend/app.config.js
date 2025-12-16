/**
 * Centralized Expo configuration that reads Google Maps API keys from environment
 * variables. This lets CI/build machines and developers supply keys at build time
 * without committing credentials to source control.
 *
 * Environment variables used:
 *  - EXPO_GOOGLE_MAPS_ANDROID  -> Android API Key
 *  - EXPO_GOOGLE_MAPS_IOS      -> iOS API Key
 */

module.exports = ({ config }) => {
  const androidKey = process.env.EXPO_GOOGLE_MAPS_ANDROID || process.env.GOOGLE_MAPS_ANDROID || '';
  const iosKey = process.env.EXPO_GOOGLE_MAPS_IOS || process.env.GOOGLE_MAPS_IOS || '';

  return {
    ...config,
    android: {
      ...(config.android || {}),
      config: {
        ...(config.android?.config || {}),
        googleMaps: {
          apiKey: androidKey,
        },
      },
    },
    ios: {
      ...(config.ios || {}),
      config: {
        ...(config.ios?.config || {}),
        googleMapsApiKey: iosKey,
      },
    },
  };
};
/**
 * Dynamic Expo app configuration
 * Reads critical runtime keys from process.env so EXPO_PUBLIC_* variables can be injected
 */
import 'dotenv/config';

export default ({ config }) => {
  return {
    ...config,
    extra: {
      API_BASE_URL: process.env.API_BASE_URL || process.env.EXPO_PUBLIC_API_BASE_URL || '',
      EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || null,
      EXPO_PUBLIC_LOCAL_IP: process.env.EXPO_PUBLIC_LOCAL_IP || null,
    },
    ios: {
      ...(config.ios || {}),
      config: {
        ...(config.ios?.config || {}),
        googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || null,
      },
    },
    android: {
      ...(config.android || {}),
      config: {
        ...(config.android?.config || {}),
        googleMaps: {
          apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || null,
        },
      },
    },
  };
};
