import axios from 'axios';
import api from '../config/api';

const GOOGLE_KEY =
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || null;

export const decodePolyline = (encoded) => {
  if (!encoded) return [];
  let index = 0;
  const len = encoded.length;
  const path = [];
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let result = 0;
    let shift = 0;
    let b;

    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);

    const deltaLat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    result = 0;
    shift = 0;

    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);

    const deltaLng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    path.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }

  return path;
};

export const getRouteBetweenPoints = async (origin, destination) => {
  if (!origin || !destination) {
    return null;
  }

  const fallback = {
    coordinates: [
      { latitude: origin.latitude, longitude: origin.longitude },
      { latitude: destination.latitude, longitude: destination.longitude },
    ],
    distanceText: null,
    durationText: null,
    steps: [],
  };

  try {
    // Try backend API first (recommended)
    const response = await api.get('/directions', {
      params: {
        originLat: origin.latitude,
        originLng: origin.longitude,
        destLat: destination.latitude,
        destLng: destination.longitude,
      },
    });

    if (response.data?.success && response.data.data) {
      return {
        coordinates: response.data.data.coordinates || fallback.coordinates,
        distanceText: response.data.data.distance || null,
        durationText: response.data.data.duration || null,
        steps: response.data.data.steps || [],
      };
    }
  } catch (error) {
    console.warn('Backend directions API failed, trying direct Google API:', error.message);
  }

  // Fallback to direct Google API if backend fails
  if (!GOOGLE_KEY) {
    return fallback;
  }

  try {
    const response = await axios.get('https://maps.googleapis.com/maps/api/directions/json', {
      params: {
        origin: `${origin.latitude},${origin.longitude}`,
        destination: `${destination.latitude},${destination.longitude}`,
        key: GOOGLE_KEY,
        mode: 'driving',
      },
    });

    if (response.data?.status !== 'OK' || !response.data.routes?.length) {
      return fallback;
    }

    const route = response.data.routes[0];
    const leg = route.legs?.[0];
    const decoded = decodePolyline(route.overview_polyline?.points);

    if (!decoded.length) {
      return fallback;
    }

    // Extract step-by-step instructions
    const steps = leg?.steps?.map((step) => ({
      instruction: step.html_instructions?.replace(/<[^>]*>/g, '') || step.instructions || '',
      distance: step.distance?.text || '',
      duration: step.duration?.text || '',
      startLocation: step.start_location ? {
        latitude: step.start_location.lat,
        longitude: step.start_location.lng,
      } : null,
      endLocation: step.end_location ? {
        latitude: step.end_location.lat,
        longitude: step.end_location.lng,
      } : null,
      maneuver: step.maneuver || '',
    })) || [];

    return {
      coordinates: decoded,
      distanceText: leg?.distance?.text || null,
      durationText: leg?.duration?.text || null,
      steps: steps,
    };
  } catch (error) {
    console.warn('Directions API failed, using fallback polyline:', error.message);
    return fallback;
  }
};

export default {
  getRouteBetweenPoints,
  decodePolyline,
};

