const asyncHandler = require('express-async-handler');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

/**
 * Get (or lazily create) the current user's cart document.
 */
const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
};

// @desc    Get current user's cart
// @route   GET /api/cart
// @access  Private
const getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  res.json({ success: true, cart });
});

// @desc    Add an item to the cart (or increment quantity)
// @route   POST /api/cart/items
// @access  Private
const addItem = asyncHandler(async (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const qty = Math.max(1, Number(quantity));

  const product = await Product.findById(productId);
  if (!product || !product.isActive) throw new ApiError(404, 'Product not found');

  const cart = await getOrCreateCart(req.user._id);
  const existing = cart.items.find((i) => i.product.equals(product._id));
  const newQty = (existing ? existing.quantity : 0) + qty;

  if (newQty > product.countInStock) {
    throw new ApiError(400, `Only ${product.countInStock} item(s) in stock`);
  }

  if (existing) {
    existing.quantity = newQty;
    existing.price = product.price; // refresh snapshot price
  } else {
    cart.items.push({
      product: product._id,
      name: product.name,
      image: product.images[0] || '',
      price: product.price,
      quantity: qty,
    });
  }

  await cart.save();
  res.status(201).json({ success: true, cart });
});

// @desc    Set the quantity of a cart item
// @route   PUT /api/cart/items/:productId
// @access  Private
const updateItem = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new ApiError(400, 'Quantity must be a positive integer');
  }

  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.find((i) => i.product.equals(req.params.productId));
  if (!item) throw new ApiError(404, 'Item not in cart');

  const product = await Product.findById(req.params.productId);
  if (!product) throw new ApiError(404, 'Product no longer exists');
  if (qty > product.countInStock) {
    throw new ApiError(400, `Only ${product.countInStock} item(s) in stock`);
  }

  item.quantity = qty;
  item.price = product.price;
  await cart.save();
  res.json({ success: true, cart });
});

// @desc    Remove an item from the cart
// @route   DELETE /api/cart/items/:productId
// @access  Private
const removeItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.find((i) => i.product.equals(req.params.productId));
  if (!item) throw new ApiError(404, 'Item not in cart');

  item.deleteOne();
  await cart.save();
  res.json({ success: true, cart });
});

// @desc    Clear the entire cart
// @route   DELETE /api/cart
// @access  Private
const clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  await cart.save();
  res.json({ success: true, cart });
});

module.exports = { getCart, addItem, updateItem, removeItem, clearCart, getOrCreateCart };
