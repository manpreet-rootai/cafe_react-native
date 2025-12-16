const MenuItem = require('../models/MenuItem');
const Category = require('../models/Category');
const { validationResult } = require('express-validator');
const { getPublicUrl } = require('../middlewares/uploadMiddleware');

const parseBoolean = (value, defaultValue = false) => {
  if (value === undefined || value === null) return defaultValue;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return ['true', '1', 'yes', 'on'].includes(value.toLowerCase());
  }
  return defaultValue;
};

const resolveCategoryForVendor = async ({ vendorId, categoryId, categoryName }) => {
  if (categoryId) {
    const category = await Category.findOne({ _id: categoryId, vendorId });
    if (!category) {
      const error = new Error('Selected category not found');
      error.statusCode = 404;
      throw error;
    }
    return category;
  }

  if (!categoryName || !categoryName.trim()) {
    return null;
  }

  const normalizedName = categoryName.trim();
  let category = await Category.findOne({
    vendorId,
    name: { $regex: new RegExp(`^${normalizedName}$`, 'i') },
  });

  if (!category) {
    category = await Category.create({ name: normalizedName, vendorId });
  }

  return category;
};

// @desc    Get all menu items
// @route   GET /api/menu
// @access  Public
exports.getMenuItems = async (req, res, next) => {
  try {
    const { category, categoryId, vendorId, search } = req.query;
    const query = { isAvailable: true };

    if (categoryId) {
      query.categoryId = categoryId;
    } else if (category) {
      query.$or = [
        { category: { $regex: category, $options: 'i' } },
        { categoryName: { $regex: category, $options: 'i' } },
      ];
    }

    const normalizedVendorId =
      vendorId && vendorId !== 'null' && vendorId !== 'undefined' ? vendorId : null;

    if (normalizedVendorId) {
      query.vendorId = normalizedVendorId;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const menuItems = await MenuItem.find(query)
      .populate('vendorId', 'name vendorInfo')
      .select(
        'name description price rating ratingCount image imageUrl category categoryId categoryName menuSection isVeg offerTag vendorId isAvailable preparationTime createdAt'
      )
      .sort({ categoryName: 1, createdAt: -1 });

    const normalizedItems = menuItems.map((item) => {
      const obj = item.toObject();
      obj.image = obj.image || obj.imageUrl || '';
      obj.categoryName = obj.categoryName || obj.category;
      obj.category = obj.categoryName || obj.category;
      obj.menuSection = obj.menuSection || obj.categoryName || obj.category;
      return obj;
    });

    res.json({
      success: true,
      count: normalizedItems.length,
      data: normalizedItems,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single menu item
// @route   GET /api/menu/:id
// @access  Public
exports.getMenuItem = async (req, res, next) => {
  try {
    const menuItem = await MenuItem.findById(req.params.id).populate('vendorId', 'name vendorInfo');

    if (!menuItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    const normalizedItem = menuItem.toObject();
    normalizedItem.image = normalizedItem.image || normalizedItem.imageUrl || '';
    normalizedItem.categoryName = normalizedItem.categoryName || normalizedItem.category;
    normalizedItem.category = normalizedItem.categoryName || normalizedItem.category;
    normalizedItem.menuSection = normalizedItem.menuSection || normalizedItem.categoryName;

    res.json({
      success: true,
      data: normalizedItem,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create menu item
// @route   POST /api/menu
// @access  Private (Vendor/Admin)
exports.createMenuItem = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { name, description, price, preparationTime } = req.body;
    const isVeg = parseBoolean(req.body.isVeg, true);
    const offerTag = req.body.offerTag || '';

    let image = '';
    if (req.file) {
      image = getPublicUrl(req, req.file);
    }

    const vendorId =
      req.user.role === 'admin' && req.body.vendorId ? req.body.vendorId : req.user.id;

    const categoryInputName = req.body.categoryName || req.body.category;
    const category = await resolveCategoryForVendor({
      vendorId,
      categoryId: req.body.categoryId,
      categoryName: categoryInputName,
    });

    if (!category) {
      return res.status(400).json({ success: false, message: 'Category selection is required' });
    }

    const menuSection =
      req.body.menuSection || req.body.section || category.name || categoryInputName;

    const menuItem = await MenuItem.create({
      name,
      description,
      category: category.name,
      categoryId: category._id,
      categoryName: category.name,
      price,
      image,
      imageUrl: image,
      menuSection,
      isVeg,
      offerTag,
      vendorId,
      preparationTime,
    });

    if (image) {
      const io = req.app.get('io');
      if (io) {
        io.emit('menuUpdated', {
          menuItemId: menuItem._id,
          vendorId: menuItem.vendorId,
          image,
        });
      }
    }

    const createdItem = menuItem.toObject();
    createdItem.image = createdItem.image || createdItem.imageUrl || '';

    res.status(201).json({
      success: true,
      data: createdItem,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update menu item
// @route   PUT /api/menu/:id
// @access  Private (Vendor/Admin)
exports.updateMenuItem = async (req, res, next) => {
  try {
    let menuItem = await MenuItem.findById(req.params.id);

    if (!menuItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    // Check ownership or admin
    if (menuItem.vendorId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    // Normalize new structured fields
    if (req.body.menuSection === undefined && req.body.section) {
      req.body.menuSection = req.body.section;
    }
    if (req.body.menuSection === undefined) {
      req.body.menuSection = menuItem.menuSection || menuItem.category;
    }
    if (req.body.isVeg !== undefined) {
      req.body.isVeg = parseBoolean(req.body.isVeg, menuItem.isVeg);
    }
    if (req.body.isSpicy !== undefined) {
      req.body.isSpicy = parseBoolean(req.body.isSpicy, menuItem.isSpicy);
    }

    // Handle image upload if provided
    if (req.file) {
      const image = getPublicUrl(req, req.file);
      req.body.image = image;
      req.body.imageUrl = image;

      const io = req.app.get('io');
      if (io) {
        io.emit('menuUpdated', {
          menuItemId: menuItem._id,
          vendorId: menuItem.vendorId,
          image,
        });
      }
    }

    if (req.body.categoryId || req.body.categoryName || req.body.category) {
      const categoryInputName = req.body.categoryName || req.body.category;
      const category = await resolveCategoryForVendor({
        vendorId: menuItem.vendorId,
        categoryId: req.body.categoryId,
        categoryName: categoryInputName,
      });

      if (!category) {
        return res.status(400).json({ success: false, message: 'Category selection is required' });
      }

      req.body.category = category.name;
      req.body.categoryId = category._id;
      req.body.categoryName = category.name;
    }

    menuItem = await MenuItem.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    const normalized = menuItem.toObject();
    normalized.image = normalized.image || normalized.imageUrl || '';
    normalized.categoryName = normalized.categoryName || normalized.category;
    normalized.category = normalized.categoryName || normalized.category;
    normalized.menuSection = normalized.menuSection || normalized.categoryName;

    res.json({
      success: true,
      data: normalized,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete menu item
// @route   DELETE /api/menu/:id
// @access  Private (Vendor/Admin)
exports.deleteMenuItem = async (req, res, next) => {
  try {
    const menuItem = await MenuItem.findById(req.params.id);

    if (!menuItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    // Check ownership or admin
    if (menuItem.vendorId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await menuItem.deleteOne();

    res.json({
      success: true,
      message: 'Menu item deleted',
    });
  } catch (error) {
    next(error);
  }
};

