const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Collects express-validator results and throws a 400 with a combined message.
 * Register after a chain of validation rules on a route.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const message = errors
    .array()
    .map((e) => e.msg)
    .join(', ');
  next(new ApiError(400, message));
};

module.exports = validate;
