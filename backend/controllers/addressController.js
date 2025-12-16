const Address = require('../models/Address');
const axios = require('axios');

// @desc    Reverse geocode coordinates to address
// @route   GET /api/address/get-current-location
// @access  Private
exports.getCurrentLocation = async (req, res, next) => {
  try {
    const { lat, lng } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required',
      });
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);

    if (isNaN(latitude) || isNaN(longitude)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid latitude or longitude',
      });
    }

    // Use OpenStreetMap Nominatim API for reverse geocoding (free, no API key needed)
    try {
      const response = await axios.get('https://nominatim.openstreetmap.org/reverse', {
        params: {
          lat: latitude,
          lon: longitude,
          format: 'json',
          addressdetails: 1,
        },
        headers: {
          'User-Agent': 'CafeApp/1.0', // Required by Nominatim
        },
      });

      const data = response.data;
      const address = data.address || {};

      // Format full address
      const addressParts = [];
      if (address.house_number) addressParts.push(address.house_number);
      if (address.road) addressParts.push(address.road);
      if (address.suburb) addressParts.push(address.suburb);
      if (address.city || address.town || address.village) {
        addressParts.push(address.city || address.town || address.village);
      }
      if (address.state) addressParts.push(address.state);
      if (address.postcode) addressParts.push(address.postcode);
      if (address.country) addressParts.push(address.country);

      const fullAddress = addressParts.length > 0
        ? addressParts.join(', ')
        : data.display_name || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

      res.json({
        success: true,
        data: {
          fullAddress,
          area: address.suburb || address.neighbourhood || address.locality || '',
          apartmentName: address.house_number || '',
          landmark: address.amenity || '',
          city: address.city || address.town || address.village || '',
          state: address.state || '',
          pincode: address.postcode || '',
          country: address.country || 'India',
          latitude,
          longitude,
          formattedAddress: data.display_name || fullAddress,
        },
      });
    } catch (geocodeError) {
      console.error('Geocoding error:', geocodeError.message);
      // Fallback to coordinates if geocoding fails
      res.json({
        success: true,
        data: {
          fullAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
          area: '',
          apartmentName: '',
          landmark: '',
          city: '',
          state: '',
          pincode: '',
          country: 'India',
          latitude,
          longitude,
          formattedAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
        },
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Save a new address
// @route   POST /api/address/save-address
// @access  Private
exports.saveAddress = async (req, res, next) => {
  try {
    const {
      label,
      fullAddress,
      area,
      apartmentName,
      landmark,
      city,
      state,
      pincode,
      country,
      latitude,
      longitude,
      isDefault,
    } = req.body;

    if (!fullAddress || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Full address, latitude, and longitude are required',
      });
    }

    // If this is set as default, unset other default addresses
    if (isDefault) {
      await Address.updateMany(
        { userId: req.user.id, isDefault: true },
        { isDefault: false }
      );
    }

    const address = await Address.create({
      userId: req.user.id,
      label: label || 'Home',
      fullAddress,
      area,
      apartmentName,
      landmark,
      city,
      state,
      pincode,
      country: country || 'India',
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      isDefault: isDefault || false,
    });

    res.status(201).json({
      success: true,
      message: 'Address saved successfully',
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all addresses for the current user
// @route   GET /api/address/get-addresses
// @access  Private
exports.getAddresses = async (req, res, next) => {
  try {
    const addresses = await Address.find({
      userId: req.user.id,
      isActive: true,
    }).sort({ isDefault: -1, createdAt: -1 });

    res.json({
      success: true,
      count: addresses.length,
      data: addresses,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single address by ID
// @route   GET /api/address/:id
// @access  Private
exports.getAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({
      _id: req.params.id,
      userId: req.user.id,
      isActive: true,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    res.json({
      success: true,
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an address
// @route   PUT /api/address/edit-address/:id
// @access  Private
exports.editAddress = async (req, res, next) => {
  try {
    const {
      label,
      fullAddress,
      area,
      apartmentName,
      landmark,
      city,
      state,
      pincode,
      country,
      latitude,
      longitude,
      isDefault,
    } = req.body;

    const address = await Address.findOne({
      _id: req.params.id,
      userId: req.user.id,
      isActive: true,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    // If this is set as default, unset other default addresses
    if (isDefault && !address.isDefault) {
      await Address.updateMany(
        { userId: req.user.id, isDefault: true, _id: { $ne: req.params.id } },
        { isDefault: false }
      );
    }

    // Update fields
    if (label !== undefined) address.label = label;
    if (fullAddress !== undefined) address.fullAddress = fullAddress;
    if (area !== undefined) address.area = area;
    if (apartmentName !== undefined) address.apartmentName = apartmentName;
    if (landmark !== undefined) address.landmark = landmark;
    if (city !== undefined) address.city = city;
    if (state !== undefined) address.state = state;
    if (pincode !== undefined) address.pincode = pincode;
    if (country !== undefined) address.country = country;
    if (latitude !== undefined) address.latitude = parseFloat(latitude);
    if (longitude !== undefined) address.longitude = parseFloat(longitude);
    if (isDefault !== undefined) address.isDefault = isDefault;

    await address.save();

    res.json({
      success: true,
      message: 'Address updated successfully',
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an address
// @route   DELETE /api/address/delete-address/:id
// @access  Private
exports.deleteAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({
      _id: req.params.id,
      userId: req.user.id,
      isActive: true,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    // Soft delete
    address.isActive = false;
    await address.save();

    res.json({
      success: true,
      message: 'Address deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

