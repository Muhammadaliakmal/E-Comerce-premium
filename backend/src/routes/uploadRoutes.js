const express = require('express');
const asyncHandler = require('express-async-handler');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const ApiError = require('../utils/ApiError');

const router = express.Router();

// @desc    Upload one or more images and return their public URLs
// @route   POST /api/uploads
// @access  Private/Admin
router.post(
  '/',
  protect,
  authorize('admin'),
  upload.array('images', 6),
  asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
      throw new ApiError(400, 'No files uploaded (field name must be "images")');
    }
    const urls = req.files.map((f) => `/uploads/${f.filename}`);
    res.status(201).json({ success: true, urls });
  })
);

module.exports = router;
