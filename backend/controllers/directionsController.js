const axios = require('axios');

/**
 * Get directions between two points using Google Directions API
 * @route GET /api/directions
 * @access Public
 */
exports.getDirections = async (req, res) => {
  const { originLat, originLng, destLat, destLng } = req.query;

  // Validate required parameters
  if (!originLat || !originLng || !destLat || !destLng) {
    return res.status(400).json({
      success: false,
      message: 'Missing required parameters: originLat, originLng, destLat, destLng',
    });
  }

  const originLatNum = parseFloat(originLat);
  const originLngNum = parseFloat(originLng);
  const destLatNum = parseFloat(destLat);
  const destLngNum = parseFloat(destLng);

  if (
    [originLatNum, originLngNum, destLatNum, destLngNum].some(
      (val) => Number.isNaN(val) || !Number.isFinite(val)
    )
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid coordinates provided',
    });
  }

  const googleApiKey =
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_KEY ||
    process.env.MAPS_API_KEY ||
    null;

  // Helper to build fallback response (do NOT return two-point straight-line coords)
  // We return an empty coordinates array and include a clear warning for the caller.
  const sendFallbackResponse = (warningMessage) => {
    console.warn(`Directions API fallback: ${warningMessage}`);
    return res.json({
      success: true,
      data: {
        coordinates: [],
        distance: null,
        duration: null,
        distanceValue: null,
        durationValue: null,
        steps: [],
        bounds: null,
        warning: warningMessage,
      },
    });
  };

  if (!googleApiKey) {
    return sendFallbackResponse('Google Maps API key not configured');
  }

  try {
    // Call Google Directions API
    const response = await axios.get('https://maps.googleapis.com/maps/api/directions/json', {
      params: {
        origin: `${originLatNum},${originLngNum}`,
        destination: `${destLatNum},${destLngNum}`,
        key: googleApiKey,
        mode: 'driving',
        alternatives: false,
      },
    });

    if (response.data.status !== 'OK' || !response.data.routes?.length) {
      const errMsg = response.data.error_message ? ` - ${response.data.error_message}` : '';
      return sendFallbackResponse(`Google Directions status: ${response.data.status}${errMsg}`);
    }

    const route = response.data.routes[0];
    const leg = route.legs?.[0];

    // Decode polyline
    const decodedPolyline = decodePolyline(route.overview_polyline?.points || '');

    // Extract step-by-step instructions
    const steps =
      leg?.steps?.map((step) => ({
        instruction: step.html_instructions?.replace(/<[^>]*>/g, '') || step.instructions || '',
        distance: step.distance?.text || '',
        duration: step.duration?.text || '',
        startLocation: step.start_location
          ? {
              latitude: step.start_location.lat,
              longitude: step.start_location.lng,
            }
          : null,
        endLocation: step.end_location
          ? {
              latitude: step.end_location.lat,
              longitude: step.end_location.lng,
            }
          : null,
        maneuver: step.maneuver || '',
        polyline: step.polyline?.points || '',
      })) || [];

    return res.json({
      success: true,
      data: {
        coordinates: decodedPolyline,
        distance: leg?.distance?.text || null,
        duration: leg?.duration?.text || null,
        distanceValue: leg?.distance?.value || null, // in meters
        durationValue: leg?.duration?.value || null, // in seconds
        steps,
        bounds: route.bounds
          ? {
              northeast: {
                latitude: route.bounds.northeast.lat,
                longitude: route.bounds.northeast.lng,
              },
              southwest: {
                latitude: route.bounds.southwest.lat,
                longitude: route.bounds.southwest.lng,
              },
            }
          : null,
      },
    });
  } catch (error) {
    return sendFallbackResponse(error.message || 'Google Directions API error');
  }
};

/**
 * Debug endpoint to test configured server API key with a sample route
 * @route GET /api/directions/_debug/test
 */
exports.debugDirectionsKey = async (req, res) => {
  const googleApiKey =
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_KEY ||
    process.env.MAPS_API_KEY ||
    null;

  if (!googleApiKey) {
    return res.status(400).json({ success: false, message: 'No Google API key configured on server (GOOGLE_MAPS_API_KEY).' });
  }

  // Use a small sample route (New Delhi -> Gurgaon) — no sensitive data
  const sampleOrigin = '28.6139,77.2090';
  const sampleDest = '28.7041,77.1025';

  try {
    const response = await axios.get('https://maps.googleapis.com/maps/api/directions/json', {
      params: {
        origin: sampleOrigin,
        destination: sampleDest,
        key: googleApiKey,
        mode: 'driving',
      },
    });

    // Return Google's full response body (status, error_message etc.) to aid debugging
    return res.json({ success: true, googleResponse: response.data });
  } catch (error) {
    // In case of transport error return diagnostic info
    return res.status(500).json({ success: false, message: error?.message || 'Error testing Directions API' });
  }
};
/**
 * Decode Google polyline string to coordinates array
 */
function decodePolyline(encoded) {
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
}


