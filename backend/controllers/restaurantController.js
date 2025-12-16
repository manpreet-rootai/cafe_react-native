const User = require('../models/User');
const MenuItem = require('../models/MenuItem');
const Offer = require('../models/Offer');
const mongoose = require('mongoose');

// @desc    Get all open restaurants with their menu items
// @route   GET /api/restaurants
// @access  Public
exports.getRestaurants = async (req, res, next) => {
  try {
    const { search, latitude, longitude } = req.query;

    // Find all restaurants (open or closed) - menu items are permanent
    const query = {
      role: 'vendor',
      isActive: true,
    };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { 'vendorInfo.cafeName': { $regex: search, $options: 'i' } },
        { 'vendorInfo.location': { $regex: search, $options: 'i' } },
      ];
    }

    const restaurants = await User.find(query)
      .select('name email vendorInfo phone location latitude longitude profilePicture')
      .sort({ 'vendorInfo.cafeName': 1 });

    const restaurantIds = restaurants.map((restaurant) => restaurant._id);
    const offers = await Offer.find({
      vendorId: { $in: restaurantIds },
      isActive: true,
      validUntil: { $gte: new Date() },
    })
      .select('title discountType discountValue code minOrderAmount vendorId validUntil')
      .sort({ validUntil: 1 });

    const offersByVendor = offers.reduce((acc, offer) => {
      const vendorId = offer.vendorId.toString();
      if (!acc[vendorId]) {
        acc[vendorId] = [];
      }
      if (acc[vendorId].length < 3) {
        acc[vendorId].push(offer);
      }
      return acc;
    }, {});

    // Get menu items for each restaurant
    const restaurantsWithMenu = await Promise.all(
      restaurants.map(async (restaurant) => {
        const menuItems = await MenuItem.find({
          vendorId: restaurant._id,
          isAvailable: true,
        })
          .select(
            'name description price rating ratingCount image imageUrl category menuSection isVeg offerTag vendorId isAvailable'
          )
          .sort({ createdAt: -1 });

        const normalizedMenu = menuItems.map((item) => {
          const obj = item.toObject();
          obj.image = obj.image || obj.imageUrl || '';
           obj.menuSection = obj.menuSection || obj.category;
          return obj;
        });

        const categoryCounts = normalizedMenu.reduce((acc, item) => {
          const key =
            item.menuSection ||
            (item.category ? item.category.charAt(0).toUpperCase() + item.category.slice(1) : 'Menu');
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});

        const restaurantImage = restaurant.vendorInfo?.restaurantImage || null;
        const vendorId = restaurant._id.toString();

        const isOpen = restaurant.vendorInfo?.isOpen || false;
        return {
          _id: restaurant._id,
          name: restaurant.vendorInfo?.cafeName || restaurant.name,
          vendorName: restaurant.name,
          location: restaurant.vendorInfo?.location || '',
          latitude: restaurant.vendorInfo?.latitude,
          longitude: restaurant.vendorInfo?.longitude,
          phone: restaurant.phone,
          isOpen,
          image: restaurantImage,
          restaurantImage,
          cuisines: restaurant.vendorInfo?.cuisines || [],
          priceForOne: restaurant.vendorInfo?.priceForOne || null,
          rating: restaurant.vendorInfo?.rating || 4.5,
          ratingCount: restaurant.vendorInfo?.ratingCount || 0,
          averageDeliveryTime: restaurant.vendorInfo?.averageDeliveryTime || '30-35 mins',
          menuCategories: Object.entries(categoryCounts).map(([title, count]) => ({ title, count })),
          offers: offersByVendor[vendorId] || [],
          menuItems: normalizedMenu,
        };
      })
    );

    // Return all restaurants, even if they have no menu items yet
    // Filter only when searching to show relevant results
    const activeRestaurants = search
      ? restaurantsWithMenu.filter((restaurant) => restaurant.menuItems.length > 0)
      : restaurantsWithMenu;
    const sortedRestaurants = activeRestaurants.sort((a, b) => Number(b.isOpen) - Number(a.isOpen));

    res.json({
      success: true,
      count: sortedRestaurants.length,
      data: sortedRestaurants,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single restaurant with menu
// @route   GET /api/restaurants/:id
// @access  Public
exports.getRestaurant = async (req, res, next) => {
  try {
    const { id } = req.params;

    console.log(`🔍 Fetching restaurant with ID: ${id}`);

    // Validate MongoDB ObjectId format using Mongoose
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      console.error(`❌ Invalid restaurant ID format: ${id}`);
      return res.status(400).json({
        success: false,
        message: 'Invalid restaurant ID format',
      });
    }

    // Find restaurant - don't filter by isActive to allow viewing even if temporarily inactive
    // This ensures restaurants can be viewed even if they're temporarily marked inactive
    // Use findById for better performance, then verify role
    let restaurant = await User.findById(id).select(
      'name email vendorInfo phone location latitude longitude profilePicture isActive role'
    );

    if (!restaurant) {
      console.error(`❌ Restaurant not found: ID=${id}, User does not exist in database`);
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found',
      });
    }

    // Check role
    if (restaurant.role !== 'vendor') {
      console.error(`❌ Restaurant role mismatch: ID=${id}, role=${restaurant.role}, expected=vendor`);
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found',
      });
    }

    console.log(`✅ Restaurant found: ID=${id}, name=${restaurant.vendorInfo?.cafeName || restaurant.name}, isActive=${restaurant.isActive}`);

    const menuItems = await MenuItem.find({
      vendorId: restaurant._id,
      isAvailable: true,
    })
      .select(
        'name description price rating ratingCount image imageUrl category menuSection isVeg offerTag vendorId isAvailable'
      )
      .sort({ category: 1, createdAt: -1 });

    const normalizedMenu = menuItems.map((item) => {
      const obj = item.toObject();
      obj.image = obj.image || obj.imageUrl || '';
      obj.menuSection = obj.menuSection || obj.category;
      return obj;
    });

    const categoryCounts = normalizedMenu.reduce((acc, item) => {
      const key =
        item.menuSection ||
        (item.category ? item.category.charAt(0).toUpperCase() + item.category.slice(1) : 'Menu');
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const offers = await Offer.find({
      vendorId: restaurant._id,
      isActive: true,
      validUntil: { $gte: new Date() },
    })
      .select('title description discountType discountValue code minOrderAmount validUntil')
      .sort({ validUntil: 1 });

    const restaurantImage = restaurant.vendorInfo?.restaurantImage || null;

    res.json({
      success: true,
      data: {
        _id: restaurant._id,
        name: restaurant.vendorInfo?.cafeName || restaurant.name,
        vendorName: restaurant.name,
        location: restaurant.vendorInfo?.location || '',
        latitude: restaurant.vendorInfo?.latitude,
        longitude: restaurant.vendorInfo?.longitude,
        phone: restaurant.phone,
        isOpen: restaurant.vendorInfo?.isOpen || false,
        image: restaurantImage,
        restaurantImage,
        cuisines: restaurant.vendorInfo?.cuisines || [],
        priceForOne: restaurant.vendorInfo?.priceForOne || null,
        rating: restaurant.vendorInfo?.rating || 4.5,
        ratingCount: restaurant.vendorInfo?.ratingCount || 0,
        averageDeliveryTime: restaurant.vendorInfo?.averageDeliveryTime || '30-35 mins',
        menuCategories: Object.entries(categoryCounts).map(([title, count]) => ({ title, count })),
        offers,
        menuItems: normalizedMenu,
      },
    });
  } catch (error) {
    next(error);
  }
};

