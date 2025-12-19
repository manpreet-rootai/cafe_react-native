// Expo app configuration (JavaScript) so we can read build-time env vars.
// This is required for native Google Maps keys used by react-native-maps.
//
// Environment variables supported:
// - EXPO_PUBLIC_API_BASE_URL / API_BASE_URL
// - EXPO_PUBLIC_LOCAL_IP
// - EXPO_PUBLIC_GOOGLE_MAPS_API_KEY (fallback for both platforms)
// - EXPO_GOOGLE_MAPS_ANDROID / GOOGLE_MAPS_ANDROID (Android-specific)
// - EXPO_GOOGLE_MAPS_IOS / GOOGLE_MAPS_IOS (iOS-specific)

try {
  // Optional: allows local `.env` usage in environments that don't auto-load it.
  // Expo CLI/EAS typically inject env vars without needing dotenv installed.
  // eslint-disable-next-line global-require
  require('dotenv').config();
} catch (_) {
  // ignore if dotenv isn't installed in this workspace
}

module.exports = ({ config }) => {
  const apiBaseUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    process.env.EXPO_PUBLIC_API_URL ||
    process.env.API_BASE_URL ||
    '';

  const sharedMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '';
  const androidMapsKey = process.env.EXPO_GOOGLE_MAPS_ANDROID || process.env.GOOGLE_MAPS_ANDROID || sharedMapsKey;
  const iosMapsKey = process.env.EXPO_GOOGLE_MAPS_IOS || process.env.GOOGLE_MAPS_IOS || sharedMapsKey;

  if (!androidMapsKey) {
    // This warning shows up during prebuild/EAS build and helps explain the runtime crash.
    console.warn('[expo] Android Google Maps API key is not set. Set EXPO_GOOGLE_MAPS_ANDROID or EXPO_PUBLIC_GOOGLE_MAPS_API_KEY.');
  }

  return {
    ...config,
    extra: {
      ...(config.extra || {}),
      API_BASE_URL: apiBaseUrl,
      EXPO_PUBLIC_API_BASE_URL: apiBaseUrl,
      EXPO_PUBLIC_LOCAL_IP: process.env.EXPO_PUBLIC_LOCAL_IP || '',
      EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: sharedMapsKey || null,
    },
    android: {
      ...(config.android || {}),
      config: {
        ...(config.android?.config || {}),
        googleMaps: {
          apiKey: androidMapsKey || null,
        },
      },
    },
    ios: {
      ...(config.ios || {}),
      config: {
        ...(config.ios?.config || {}),
        googleMapsApiKey: iosMapsKey || null,
      },
    },
  };
};
