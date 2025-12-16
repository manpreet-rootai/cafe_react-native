const axios = require('axios');

/**
 * Get route directions from origin to destination using Google Directions API
 * Falls back to straight line if API key is not configured
 */
exports.getRouteDirections = async (origin, destination) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  
  if (!apiKey) {
    const warning = 'Google Maps API key not configured. Directions API results unavailable.';
    console.warn('⚠️', warning);
    // Do not return two-point fallback coordinates; return empty coordinates and a warning instead.
    return {
      polyline: null,
      coordinates: [],
      distance: null,
      duration: null,
      warning,
    };
  }

  try {
    const response = await axios.get('https://maps.googleapis.com/maps/api/directions/json', {
      params: {
        origin: `${origin.latitude},${origin.longitude}`,
        destination: `${destination.latitude},${destination.longitude}`,
        key: apiKey,
        mode: 'driving', // or 'walking', 'bicycling', 'transit'
      },
    });

    if (response.data.status !== 'OK' || !response.data.routes || response.data.routes.length === 0) {
      const msg = response.data.error_message || 'No routes returned';
      console.warn('⚠️ Google Directions API returned no routes:', response.data.status, msg);
      // Do NOT return a two-point straight-line fallback here. Returning two-point straight-line
      // coordinates causes clients to render a misleading straight-line route. Instead, return
      // an empty coordinates array plus a warning so callers can choose whether to display a route.
      return {
        polyline: null,
        coordinates: [],
        distance: null,
        duration: null,
        warning: `Google Directions status: ${response.data.status}${msg ? ' - ' + msg : ''}`,
      };
    }

    const route = response.data.routes[0];
    const leg = route.legs[0];
    
    // Decode polyline to get coordinates
    const polyline = require('@mapbox/polyline');
    const decodedPolyline = polyline.decode(route.overview_polyline.points);

    const coordinates = decodedPolyline.map(([lat, lng]) => ({
      latitude: lat,
      longitude: lng,
    }));

    return {
      polyline: route.overview_polyline?.points || null,
      coordinates,
      distance: leg.distance?.text || null,
      duration: leg.duration?.text || null,
      distanceValue: leg.distance?.value || null,
      durationValue: leg.duration?.value || null,
    };
  } catch (error) {
    // Log full error details from Google if present to aid debugging, especially REQUEST_DENIED
    if (error?.response?.data) {
      console.error('Directions API error response:', JSON.stringify(error.response.data));
    } else {
      console.error('Error fetching directions:', error.message || error);
    }
    // Return only the required fields when API fails
    return {
      polyline: null,
      coordinates: [],
      distance: null,
      duration: null,
      warning: error?.response?.data?.error_message || error?.message || 'Directions API error',
    };
  }
};

