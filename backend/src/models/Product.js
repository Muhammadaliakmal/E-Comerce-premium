const mongoose = require('mongoose');

const slugify = (str) =>
  str
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const reviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
  },
  { timestamps: true }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    slug: { type: String, unique: true, index: true },
    description: {
      type: String,
      required: [true, 'Product description is required'],
    },
    brand: { type: String, default: 'Generic' },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Product category is required'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      default: 0,
    },
    // Optional compare-at / original price for showing discounts.
    compareAtPrice: { type: Number, min: 0 },
    countInStock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    sku: { type: String, unique: true, sparse: true },
    images: [{ type: String }],
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    reviews: [reviewSchema],
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Text index for search on name / description / brand.
productSchema.index({ name: 'text', description: 'text', brand: 'text' });

productSchema.pre('validate', function (next) {
  if (this.isModified('name') || !this.slug) {
    const base = slugify(this.name);
    // Append a short random suffix to reduce slug collisions.
    this.slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;
  }
  next();
});

// Recalculate aggregate rating whenever reviews change.
productSchema.methods.recalcRating = function () {
  if (this.reviews.length === 0) {
    this.rating = 0;
    this.numReviews = 0;
    return;
  }
  const total = this.reviews.reduce((sum, r) => sum + r.rating, 0);
  this.numReviews = this.reviews.length;
  this.rating = Math.round((total / this.reviews.length) * 10) / 10;
};

module.exports = mongoose.model('Product', productSchema);
