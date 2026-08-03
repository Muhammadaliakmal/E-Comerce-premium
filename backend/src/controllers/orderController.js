const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

const SHIPPING_FLAT = Number(process.env.SHIPPING_FLAT || 200);
const FREE_SHIPPING_THRESHOLD = Number(process.env.FREE_SHIPPING_THRESHOLD || 5000);
const TAX_RATE = Number(process.env.TAX_RATE || 0); // e.g. 0.17 for 17%

/**
 * Compute pricing totals from a list of order items.
 */
const computeTotals = (items) => {
  const itemsPrice = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shippingPrice = itemsPrice >= FREE_SHIPPING_THRESHOLD || itemsPrice === 0
    ? 0
    : SHIPPING_FLAT;
  const taxPrice = Math.round(itemsPrice * TAX_RATE * 100) / 100;
  const totalPrice = itemsPrice + shippingPrice + taxPrice;
  return { itemsPrice, shippingPrice, taxPrice, totalPrice };
};

// @desc    Create an order from the user's cart
// @route   POST /api/orders
// @access  Private
const createOrder = asyncHandler(async (req, res) => {
  const { shippingAddress, paymentMethod = 'cod' } = req.body;
  if (!shippingAddress) throw new ApiError(400, 'Shipping address is required');

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || cart.items.length === 0) {
    throw new ApiError(400, 'Your cart is empty');
  }

  // Build order items from current product data & validate stock.
  const orderItems = [];
  for (const item of cart.items) {
    const product = await Product.findById(item.product);
    if (!product || !product.isActive) {
      throw new ApiError(400, `Product "${item.name}" is no longer available`);
    }
    if (item.quantity > product.countInStock) {
      throw new ApiError(400, `Only ${product.countInStock} left of "${product.name}"`);
    }
    orderItems.push({
      product: product._id,
      name: product.name,
      image: product.images[0] || '',
      price: product.price,
      quantity: item.quantity,
    });
  }

  const totals = computeTotals(orderItems);

  // Use a transaction if supported (replica set); fall back gracefully.
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      // Decrement stock atomically.
      for (const item of orderItems) {
        const updated = await Product.findOneAndUpdate(
          { _id: item.product, countInStock: { $gte: item.quantity } },
          { $inc: { countInStock: -item.quantity } },
          { session, new: true }
        );
        if (!updated) {
          throw new ApiError(400, `Insufficient stock for "${item.name}"`);
        }
      }

      order = await Order.create(
        [
          {
            user: req.user._id,
            orderItems,
            shippingAddress,
            paymentMethod,
            ...totals,
          },
        ],
        { session }
      );
      order = order[0];

      // Empty the cart.
      cart.items = [];
      await cart.save({ session });
    });
  } catch (err) {
    // If transactions aren't supported, retry once without a session.
    if (err.code === 20 || /Transaction numbers|replica set/i.test(err.message)) {
      for (const item of orderItems) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { countInStock: -item.quantity } }
        );
      }
      order = await Order.create({
        user: req.user._id,
        orderItems,
        shippingAddress,
        paymentMethod,
        ...totals,
      });
      cart.items = [];
      await cart.save();
    } else {
      throw err;
    }
  } finally {
    session.endSession();
  }

  res.status(201).json({ success: true, order });
});

// @desc    Get logged-in user's orders
// @route   GET /api/orders/my
// @access  Private
const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort('-createdAt');
  res.json({ success: true, count: orders.length, orders });
});

// @desc    Get an order by id (owner or admin)
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) throw new ApiError(404, 'Order not found');

  const isOwner = order.user._id.equals(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not authorized to view this order');
  }
  res.json({ success: true, order });
});

// @desc    List all orders (admin)
// @route   GET /api/orders
// @access  Private/Admin
const getAllOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.isPaid !== undefined) filter.isPaid = req.query.isPaid === 'true';

  const [orders, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email').sort('-createdAt').skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: orders.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    orders,
  });
});

// @desc    Update order status (admin)
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const allowed = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) throw new ApiError(400, 'Invalid status');

  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');

  // Restock if cancelling an order that wasn't already cancelled.
  if (status === 'cancelled' && order.status !== 'cancelled') {
    for (const item of order.orderItems) {
      await Product.updateOne(
        { _id: item.product },
        { $inc: { countInStock: item.quantity } }
      );
    }
  }

  order.status = status;
  if (status === 'delivered') order.deliveredAt = new Date();
  await order.save();

  res.json({ success: true, order });
});

// @desc    Mark an order as paid (used by COD-confirm or manual admin action)
// @route   PUT /api/orders/:id/pay
// @access  Private/Admin
const markOrderPaid = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');

  order.isPaid = true;
  order.paidAt = new Date();
  order.paymentResult = {
    id: req.body.id || 'manual',
    status: 'paid',
    updateTime: new Date().toISOString(),
    email: req.body.email,
  };
  await order.save();
  res.json({ success: true, order });
});

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  markOrderPaid,
  computeTotals,
};
