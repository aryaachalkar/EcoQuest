// ═══════════════════════════════════════════════════════════════
//  User & Leaderboard Routes — /api/users
// ═══════════════════════════════════════════════════════════════

const express = require('express');
const { body, query } = require('express-validator');
const { getMe, updateProfile, getLeaderboard } = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.get('/me', protect, getMe);

router.put(
  '/me',
  protect,
  [
    body('firstName').optional().trim().notEmpty().withMessage('First name cannot be empty'),
    body('lastName').optional().trim().notEmpty().withMessage('Last name cannot be empty'),
    body('schoolName').optional().trim().notEmpty().withMessage('School name cannot be empty'),
    body('classStandard')
      .optional()
      .isInt({ min: 1, max: 10 })
      .withMessage('Class must be between 1 and 10'),
    handleValidation,
  ],
  updateProfile
);

router.get(
  '/leaderboard',
  [
    query('classStandard')
      .optional()
      .isInt({ min: 1, max: 10 })
      .withMessage('classStandard filter must be between 1 and 10'),
    handleValidation,
  ],
  getLeaderboard
);

module.exports = router;
