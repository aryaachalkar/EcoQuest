// ═══════════════════════════════════════════════════════════════
//  Auth Controller
// ═══════════════════════════════════════════════════════════════

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function generateToken(userId) {
  if (!process.env.JWT_SECRET) {
    throw new ApiError(500, 'Server authentication configuration error');
  }
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function formatUser(user) {
  return {
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    name: `${user.firstName} ${user.lastName}`,
    email: user.email,
    rollNumber: user.rollNumber,
    classStandard: user.classStandard,
    schoolName: user.schoolName,
    role: user.role,
    totalPoints: user.totalPoints,
    createdAt: user.createdAt,
  };
}

// POST /api/auth/register
// Public registration always creates 'student' accounts to prevent
// self-elevation to privileged 'teacher' or 'ngo' roles.
const register = asyncHandler(async (req, res) => {
  const { firstName, lastName, schoolName, classStandard, email, rollNumber, password } = req.body;

  const existingUser = await User.findOne({
    $or: [
      { email: email.toLowerCase() },
      { rollNumber: rollNumber.toUpperCase() },
    ],
  });

  if (existingUser) {
    throw new ApiError(409, 'A user with this email or roll number already exists');
  }

  const user = await User.create({
    firstName,
    lastName,
    schoolName,
    classStandard: Number(classStandard),
    email,
    rollNumber,
    password,
    role: 'student',
  });

  const token = generateToken(user._id);

  res.status(201).json({
    success: true,
    message: 'Account created successfully!',
    token,
    user: formatUser(user),
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { identifier, password, role } = req.body;

  const query = {
    $or: [
      { email: identifier.toLowerCase() },
      { rollNumber: identifier.toUpperCase() },
    ],
  };

  if (role) {
    query.role = role;
  }

  const user = await User.findOne(query).select('+password');

  // Use the same generic message whether the user or password failed
  // to avoid account enumeration.
  if (!user) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const token = generateToken(user._id);

  res.json({
    success: true,
    message: 'Welcome back!',
    token,
    user: formatUser(user),
  });
});

module.exports = { register, login, formatUser };
