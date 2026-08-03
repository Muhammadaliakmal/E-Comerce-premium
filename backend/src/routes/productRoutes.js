const express = require('express');
const {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  createReview,
  deleteReview,
} = require('../controllers/productController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/', getProducts);
router.get('/:idOrSlug', getProduct);

// Reviews (authenticated users)
router.post('/:id/reviews', protect, createReview);
router.delete('/:id/reviews/:reviewId', protect, deleteReview);

// Admin CRUD (accepts up to 6 image files under field name "images")
router.post('/', protect, authorize('admin'), upload.array('images', 6), createProduct);
router.put('/:id', protect, authorize('admin'), upload.array('images', 6), updateProduct);
router.delete('/:id', protect, authorize('admin'), deleteProduct);

module.exports = router;
