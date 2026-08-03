const express = require('express');
const {
  createPaymentIntent,
  confirmPayment,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Note: the Stripe webhook is mounted separately in app.js because it needs the
// raw request body (before express.json parses it).

router.post('/create-intent', protect, createPaymentIntent);
router.post('/confirm', protect, confirmPayment);

module.exports = router;
