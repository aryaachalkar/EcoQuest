// ═══════════════════════════════════════════════════════════════
//  Task Routes — /api/tasks
// ═══════════════════════════════════════════════════════════════

const express = require('express');
const { body, query } = require('express-validator');
const {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  getMySubmissions,
  uploadProof,
  getPendingReviews,
  reviewSubmission,
} = require('../controllers/taskController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { handleValidation, validateObjectId } = require('../middleware/validate');

const router = express.Router();

router.get(
  '/',
  [
    query('difficulty')
      .optional()
      .isIn(['easy', 'medium', 'hard'])
      .withMessage('difficulty must be easy, medium, or hard'),
    handleValidation,
  ],
  getTasks
);

// Register static routes before /:id param route.
router.get('/my-submissions', protect, getMySubmissions);

router.get(
  '/pending-reviews',
  protect,
  authorize('teacher', 'ngo'),
  [
    query('status')
      .optional()
      .isIn(['pending', 'approved', 'rejected'])
      .withMessage('status must be pending, approved, or rejected'),
    handleValidation,
  ],
  getPendingReviews
);

router.post(
  '/upload-proof',
  protect,
  upload.single('proofImage'),
  uploadProof
);

router.put(
  '/review/:submissionId',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('submissionId'),
  [
    body('status')
      .isIn(['approved', 'rejected'])
      .withMessage("Status must be 'approved' or 'rejected'"),
    body('reviewerNote')
      .optional()
      .isString()
      .isLength({ max: 500 })
      .withMessage('reviewerNote must be at most 500 characters'),
    handleValidation,
  ],
  reviewSubmission
);

router.get('/:id', validateObjectId('id'), getTaskById);

router.post(
  '/',
  protect,
  authorize('teacher', 'ngo'),
  [
    body('title').trim().notEmpty().withMessage('Task title is required'),
    body('description').trim().notEmpty().withMessage('Task description is required'),
    body('pointsReward')
      .isInt({ min: 1, max: 1000 })
      .withMessage('pointsReward must be between 1 and 1000'),
    body('difficulty')
      .optional()
      .isIn(['easy', 'medium', 'hard'])
      .withMessage('difficulty must be easy, medium, or hard'),
    body('icon').optional().trim(),
    handleValidation,
  ],
  createTask
);

router.put(
  '/:id',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('id'),
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
    body('pointsReward')
      .optional()
      .isInt({ min: 1, max: 1000 })
      .withMessage('pointsReward must be between 1 and 1000'),
    body('difficulty')
      .optional()
      .isIn(['easy', 'medium', 'hard'])
      .withMessage('difficulty must be easy, medium, or hard'),
    body('icon').optional().trim(),
    handleValidation,
  ],
  updateTask
);

router.delete(
  '/:id',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('id'),
  deleteTask
);

module.exports = router;
