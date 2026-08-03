const asyncHandler = require('express-async-handler');
const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

// @desc    List categories
// @route   GET /api/categories
// @access  Public
const getCategories = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.active !== undefined) {
    filter.isActive = req.query.active === 'true';
  }
  const categories = await Category.find(filter)
    .populate('parent', 'name slug')
    .sort('name');
  res.json({ success: true, count: categories.length, categories });
});

// @desc    Get single category by id or slug
// @route   GET /api/categories/:idOrSlug
// @access  Public
const getCategory = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  const query = idOrSlug.match(/^[0-9a-fA-F]{24}$/)
    ? { _id: idOrSlug }
    : { slug: idOrSlug };

  const category = await Category.findOne(query).populate('parent', 'name slug');
  if (!category) throw new ApiError(404, 'Category not found');
  res.json({ success: true, category });
});

// @desc    Create category
// @route   POST /api/categories
// @access  Private/Admin
const createCategory = asyncHandler(async (req, res) => {
  const { name, description, parent } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : req.body.image;

  const category = await Category.create({ name, description, parent: parent || null, image });
  res.status(201).json({ success: true, category });
});

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private/Admin
const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');

  const { name, description, parent, isActive } = req.body;
  if (name !== undefined) category.name = name;
  if (description !== undefined) category.description = description;
  if (parent !== undefined) category.parent = parent || null;
  if (isActive !== undefined) category.isActive = isActive;
  if (req.file) category.image = `/uploads/${req.file.filename}`;
  else if (req.body.image !== undefined) category.image = req.body.image;

  await category.save();
  res.json({ success: true, category });
});

// @desc    Delete category (blocked if products reference it)
// @route   DELETE /api/categories/:id
// @access  Private/Admin
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');

  const inUse = await Product.countDocuments({ category: category._id });
  if (inUse > 0) {
    throw new ApiError(400, `Cannot delete: ${inUse} product(s) use this category`);
  }

  await category.deleteOne();
  res.json({ success: true, message: 'Category removed' });
});

module.exports = {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
