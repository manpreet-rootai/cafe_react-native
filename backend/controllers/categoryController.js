const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');

exports.createCategory = async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }

    const normalizedName = name.trim();
    const existing = await Category.findOne({
      vendorId: req.user.id,
      name: { $regex: new RegExp(`^${normalizedName}$`, 'i') },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Category already exists',
        data: existing,
      });
    }

    const category = await Category.create({
      name: normalizedName,
      vendorId: req.user.id,
    });

    res.status(201).json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

exports.getCategories = async (req, res, next) => {
  try {
    const vendorId =
      req.user.role === 'admin' && req.query.vendorId ? req.query.vendorId : req.user.id;

    const categories = await Category.find({ vendorId }).sort({ name: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({ _id: req.params.id, vendorId: req.user.id });
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    const menuItemCount = await MenuItem.countDocuments({
      vendorId: req.user.id,
      categoryId: category._id,
    });

    if (menuItemCount) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete category with linked menu items',
      });
    }

    await category.deleteOne();
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    next(error);
  }
};

