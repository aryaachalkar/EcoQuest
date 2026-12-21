// ═══════════════════════════════════════════════════════════════
//  Validation Helpers Middleware
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Checks express-validator results and forwards a structured 400 ApiError
 * when any validation rule fails.
 */
function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const formatted = result.array().map((err) => ({
    field: err.path || err.param,
    msg: err.msg,
  }));

  return next(new ApiError(400, formatted[0].msg, formatted));
}

/**
 * Validates that a route param is a valid MongoDB ObjectId.
 */
function validateObjectId(paramName) {
  return (req, res, next) => {
    const value = req.params[paramName];
    if (!mongoose.isValidObjectId(value)) {
      return next(new ApiError(400, `Invalid ${paramName} format`));
    }
    next();
  };
}

module.exports = { handleValidation, validateObjectId };
