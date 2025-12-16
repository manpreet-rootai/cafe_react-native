import axios from 'axios';

const MAPBOX_TOKEN =
  process.env.EXPO_PUBLIC_MAPBOX_TOKEN ||
  process.env.MAPBOX_ACCESS_TOKEN ||
  process.env.MAPBOX_TOKEN;

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

const MAPBOX_FILTER_TYPES = {
  state: 'region',
  city: 'place,locality',
  town: 'place,locality',
  village: 'place,locality',
  area: 'neighborhood,locality',
  landmark: 'poi',
  all: 'region,place,locality,neighborhood,poi',
};

const normalizeMapboxResult = (feature) => {
  if (!feature) return null;

  const context = feature.context || [];
  const getContextValue = (type) => {
    const ctx = context.find((item) => item.id.startsWith(type));
    return ctx ? ctx.text : '';
  };

  const state = getContextValue('region');
  const district = getContextValue('district');
  const city = getContextValue('place') || getContextValue('locality');
  const postcode = getContextValue('postcode');
  const country = getContextValue('country') || 'India';

  return {
    id: feature.id,
    source: 'mapbox',
    displayName: feature.place_name,
    fullAddress: feature.text || feature.place_name,
    area: district || feature.properties?.neighborhood || '',
    city,
    state,
    pincode: postcode || '',
    country,
    latitude: feature.center?.[1],
    longitude: feature.center?.[0],
    landmark: feature.properties?.landmark || '',
    type: feature.place_type?.[0] || 'unknown',
  };
};

const normalizeNominatimResult = (item) => {
  if (!item) return null;
  const address = item.address || {};
  const addressParts = [];

  if (address.house_number) addressParts.push(address.house_number);
  if (address.road) addressParts.push(address.road);
  if (address.suburb) addressParts.push(address.suburb);
  if (address.city || address.town || address.village) {
    addressParts.push(address.city || address.town || address.village);
  }
  if (address.state) addressParts.push(address.state);
  if (address.postcode) addressParts.push(address.postcode);

  return {
    id: item.place_id?.toString(),
    source: 'osm',
    displayName: item.display_name,
    fullAddress: addressParts.length > 0 ? addressParts.join(', ') : item.display_name,
    area: address.suburb || address.neighbourhood || address.locality || '',
    city: address.city || address.town || address.village || '',
    state: address.state || '',
    pincode: address.postcode || '',
    country: address.country || 'India',
    latitude: parseFloat(item.lat),
    longitude: parseFloat(item.lon),
    landmark: address.attraction || address.public_building || '',
    type: item.type || 'unknown',
  };
};

export const searchLocations = async (query, filter = 'all') => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  const normalizedFilter = MAPBOX_FILTER_TYPES[filter] ? filter : 'all';

  if (MAPBOX_TOKEN) {
    try {
      const response = await axios.get(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`,
        {
          params: {
            access_token: MAPBOX_TOKEN,
            autocomplete: true,
            country: 'IN',
            limit: 8,
            language: 'en',
            types: MAPBOX_FILTER_TYPES[normalizedFilter],
          },
        }
      );

      const results = response.data?.features?.map(normalizeMapboxResult).filter(Boolean);
      if (results?.length) {
        return results;
      }
    } catch (error) {
      console.warn('Mapbox search failed, falling back to OpenStreetMap:', error.message);
    }
  }

  try {
    const response = await axios.get(NOMINATIM_URL, {
      params: {
        q: `${query}, India`,
        format: 'json',
        addressdetails: 1,
        limit: 10,
        countrycodes: 'in',
        dedupe: 1,
        extratags: 1,
      },
      headers: {
        'User-Agent': 'CafeApp/1.0',
      },
    });

    return response.data?.map(normalizeNominatimResult).filter(Boolean) || [];
  } catch (error) {
    console.error('OpenStreetMap search failed:', error.message);
    return [];
  }
};

export const shapeLocationForStore = (location) => {
  if (!location) return null;
  return {
    id: location.id || `${location.latitude},${location.longitude}`,
    displayName: location.displayName || location.fullAddress,
    fullAddress: location.fullAddress || location.displayName,
    area: location.area || '',
    city: location.city || '',
    state: location.state || '',
    pincode: location.pincode || '',
    country: location.country || 'India',
    latitude: Number(location.latitude),
    longitude: Number(location.longitude),
    landmark: location.landmark || '',
    type: location.type || 'unknown',
    source: location.source || 'manual',
  };
};

export default {
  searchLocations,
  shapeLocationForStore,
};

