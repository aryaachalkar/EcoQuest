// ═══════════════════════════════════════════════════════════════
//  Authentication Routes — /api/auth
// ═══════════════════════════════════════════════════════════════

const express = require('express');
const { body } = require('express-validator');
const { register, login } = require('../controllers/authController');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('schoolName').trim().notEmpty().withMessage('School name is required'),
    body('classStandard')
      .isInt({ min: 1, max: 10 })
      .withMessage('Class must be between 1 and 10'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('rollNumber').trim().notEmpty().withMessage('Roll number is required'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters'),
    handleValidation,
  ],
  register
);

router.post(
  '/login',
  [
    body('identifier').trim().notEmpty().withMessage('Email or Roll Number is required'),
    body('password').notEmpty().withMessage('Password is required'),
    body('role')
      .optional()
      .isIn(['student', 'teacher', 'ngo'])
      .withMessage('Invalid role'),
    handleValidation,
  ],
  login
);

module.exports = router;
