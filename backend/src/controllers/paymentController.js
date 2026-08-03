const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');

// Lazily initialize Stripe only if a key is configured.
const stripeKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeKey ? require('stripe')(stripeKey) : null;

const ensureStripe = () => {
  if (!stripe) {
    throw new ApiError(503, 'Payments are not configured (STRIPE_SECRET_KEY missing)');
  }
};

// @desc    Create a Stripe PaymentIntent for an existing order
// @route   POST /api/payments/create-intent
// @access  Private
const createPaymentIntent = asyncHandler(async (req, res) => {
  ensureStripe();
  const { orderId } = req.body;

  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Order not found');
  if (!order.user.equals(req.user._id)) {
    throw new ApiError(403, 'Not authorized for this order');
  }
  if (order.isPaid) throw new ApiError(400, 'Order is already paid');

  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(order.totalPrice * 100), // smallest currency unit
    currency: process.env.STRIPE_CURRENCY || 'usd',
    metadata: { orderId: order._id.toString(), userId: req.user._id.toString() },
  });

  res.json({
    success: true,
    clientSecret: paymentIntent.client_secret,
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
  });
});

// @desc    Confirm payment (client-side confirmation fallback)
// @route   POST /api/payments/confirm
// @access  Private
const confirmPayment = asyncHandler(async (req, res) => {
  ensureStripe();
  const { orderId, paymentIntentId } = req.body;

  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Order not found');
  if (!order.user.equals(req.user._id)) {
    throw new ApiError(403, 'Not authorized for this order');
  }

  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  if (intent.status !== 'succeeded') {
    throw new ApiError(400, `Payment not completed (status: ${intent.status})`);
  }

  order.isPaid = true;
  order.paidAt = new Date();
  order.status = order.status === 'pending' ? 'processing' : order.status;
  order.paymentResult = {
    id: intent.id,
    status: intent.status,
    updateTime: new Date().toISOString(),
    email: req.user.email,
  };
  await order.save();

  res.json({ success: true, order });
});

// @desc    Stripe webhook (raw body). Marks orders paid on payment_intent.succeeded.
// @route   POST /api/payments/webhook
// @access  Public (verified via signature)
const stripeWebhook = asyncHandler(async (req, res) => {
  ensureStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers['stripe-signature'];

  let event;
  try {
    event = webhookSecret
      ? stripe.webhooks.constructEvent(req.body, signature, webhookSecret)
      : JSON.parse(req.body);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object;
    const orderId = intent.metadata && intent.metadata.orderId;
    if (orderId) {
      const order = await Order.findById(orderId);
      if (order && !order.isPaid) {
        order.isPaid = true;
        order.paidAt = new Date();
        order.status = order.status === 'pending' ? 'processing' : order.status;
        order.paymentResult = {
          id: intent.id,
          status: intent.status,
          updateTime: new Date().toISOString(),
        };
        await order.save();
      }
    }
  }

  res.json({ received: true });
});

module.exports = { createPaymentIntent, confirmPayment, stripeWebhook };
