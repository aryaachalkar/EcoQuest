// ═══════════════════════════════════════════════════════════════
//  JWT Authentication & Role Authorization Middleware
// ═══════════════════════════════════════════════════════════════

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Protects routes — verifies JWT from Authorization Bearer header.
 * Attaches the user document (without password) to req.user.
 */
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Not authorized — no token provided');
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    throw new ApiError(401, 'Not authorized — no token provided');
  }

  if (!process.env.JWT_SECRET) {
    throw new ApiError(500, 'Server authentication configuration error');
  }

  const decoded = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ['HS256'],
  });

  const user = await User.findById(decoded.id);
  if (!user) {
    throw new ApiError(401, 'User belonging to this token no longer exists');
  }

  req.user = user;
  next();
});

/**
 * Restricts access to specific roles (e.g., 'teacher', 'ngo').
 * Must be used AFTER the protect middleware.
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Role '${req.user ? req.user.role : 'guest'}' is not authorized to access this route`
        )
      );
    }
    next();
  };
};

module.exports = { protect, authorize };
