const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');

// @desc    List products with search, filter, sort, pagination
// @route   GET /api/products
// @access  Public
const getProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 12);
  const skip = (page - 1) * limit;

  const filter = { isActive: true };

  // Keyword search (text index).
  if (req.query.keyword) {
    filter.$text = { $search: req.query.keyword };
  }

  // Category by id or slug.
  if (req.query.category) {
    const cat = req.query.category.match(/^[0-9a-fA-F]{24}$/)
      ? await Category.findById(req.query.category)
      : await Category.findOne({ slug: req.query.category });
    if (cat) filter.category = cat._id;
    else filter.category = null; // no match -> empty result
  }

  if (req.query.brand) filter.brand = req.query.brand;
  if (req.query.featured !== undefined) filter.isFeatured = req.query.featured === 'true';

  // Price range.
  if (req.query.minPrice || req.query.maxPrice) {
    filter.price = {};
    if (req.query.minPrice) filter.price.$gte = Number(req.query.minPrice);
    if (req.query.maxPrice) filter.price.$lte = Number(req.query.maxPrice);
  }

  // Sorting.
  const sortMap = {
    newest: '-createdAt',
    oldest: 'createdAt',
    priceAsc: 'price',
    priceDesc: '-price',
    rating: '-rating',
    name: 'name',
  };
  const sort = sortMap[req.query.sort] || '-createdAt';

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: products.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    products,
  });
});

// @desc    Get single product by id or slug
// @route   GET /api/products/:idOrSlug
// @access  Public
const getProduct = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  const query = idOrSlug.match(/^[0-9a-fA-F]{24}$/)
    ? { _id: idOrSlug }
    : { slug: idOrSlug };

  const product = await Product.findOne(query)
    .populate('category', 'name slug')
    .populate('reviews.user', 'name avatar');

  if (!product) throw new ApiError(404, 'Product not found');
  res.json({ success: true, product });
});

// @desc    Create product
// @route   POST /api/products
// @access  Private/Admin
const createProduct = asyncHandler(async (req, res) => {
  const body = { ...req.body };

  // Images: uploaded files take priority, else accept an images array/string.
  if (req.files && req.files.length) {
    body.images = req.files.map((f) => `/uploads/${f.filename}`);
  } else if (typeof body.images === 'string') {
    body.images = body.images.split(',').map((s) => s.trim()).filter(Boolean);
  }

  const product = await Product.create(body);
  res.status(201).json({ success: true, product });
});

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private/Admin
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  const fields = [
    'name', 'description', 'brand', 'category', 'price', 'compareAtPrice',
    'countInStock', 'sku', 'isFeatured', 'isActive',
  ];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) product[f] = req.body[f];
  });

  // New uploaded images replace, or append if append=true.
  if (req.files && req.files.length) {
    const newImages = req.files.map((f) => `/uploads/${f.filename}`);
    product.images = req.body.append === 'true'
      ? [...product.images, ...newImages]
      : newImages;
  } else if (req.body.images !== undefined) {
    product.images = typeof req.body.images === 'string'
      ? req.body.images.split(',').map((s) => s.trim()).filter(Boolean)
      : req.body.images;
  }

  await product.save();
  res.json({ success: true, product });
});

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private/Admin
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  await product.deleteOne();
  res.json({ success: true, message: 'Product removed' });
});

// @desc    Create/replace current user's review for a product
// @route   POST /api/products/:id/reviews
// @access  Private
const createReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  const existing = product.reviews.find((r) => r.user.equals(req.user._id));
  if (existing) {
    existing.rating = Number(rating);
    existing.comment = comment;
  } else {
    product.reviews.push({
      user: req.user._id,
      name: req.user.name,
      rating: Number(rating),
      comment,
    });
  }

  product.recalcRating();
  await product.save();
  res.status(201).json({ success: true, message: 'Review saved', product });
});

// @desc    Delete a review (owner or admin)
// @route   DELETE /api/products/:id/reviews/:reviewId
// @access  Private
const deleteReview = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  const review = product.reviews.id(req.params.reviewId);
  if (!review) throw new ApiError(404, 'Review not found');

  if (!review.user.equals(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not authorized to delete this review');
  }

  review.deleteOne();
  product.recalcRating();
  await product.save();
  res.json({ success: true, message: 'Review removed', product });
});

module.exports = {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  createReview,
  deleteReview,
};
