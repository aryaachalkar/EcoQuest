// ═══════════════════════════════════════════════════════════════
//  Quiz Routes — /api/quizzes
// ═══════════════════════════════════════════════════════════════

const express = require('express');
const { body } = require('express-validator');
const {
  getMyAttempts,
  getQuizByLessonId,
  getQuizForManagement,
  submitQuiz,
  createQuiz,
  updateQuiz,
  deleteQuiz,
} = require('../controllers/quizController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation, validateObjectId } = require('../middleware/validate');

const router = express.Router();

// Register static paths before /:lessonId param route.
router.get('/my-attempts', protect, getMyAttempts);

router.get(
  '/manage/:lessonId',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('lessonId'),
  getQuizForManagement
);

router.get('/:lessonId', validateObjectId('lessonId'), getQuizByLessonId);

router.post(
  '/submit',
  protect,
  [
    body('quizId').isMongoId().withMessage('A valid quizId is required'),
    body('answers')
      .isArray({ min: 1 })
      .withMessage('answers must be a non-empty array'),
    body('answers.*.questionId')
      .isMongoId()
      .withMessage('Each answer must include a valid questionId'),
    body('answers.*.selectedAnswer')
      .isString()
      .notEmpty()
      .withMessage('Each answer must include a selectedAnswer string'),
    handleValidation,
  ],
  submitQuiz
);

router.post(
  '/',
  protect,
  authorize('teacher', 'ngo'),
  [
    body('lessonId').isMongoId().withMessage('A valid lessonId is required'),
    body('title').trim().notEmpty().isLength({ max: 120 }).withMessage('Quiz title is required (max 120 chars)'),
    body('pointsPerQuestion')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('pointsPerQuestion must be an integer between 1 and 100'),
    body('questions').isArray({ min: 1 }).withMessage('At least 1 question is required'),
    handleValidation,
  ],
  createQuiz
);

router.put(
  '/:id',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('id'),
  [
    body('title').optional().trim().notEmpty().isLength({ max: 120 }).withMessage('Quiz title cannot be empty (max 120 chars)'),
    body('pointsPerQuestion')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('pointsPerQuestion must be an integer between 1 and 100'),
    body('questions').optional().isArray({ min: 1 }).withMessage('At least 1 question is required'),
    handleValidation,
  ],
  updateQuiz
);

router.delete(
  '/:id',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('id'),
  deleteQuiz
);

module.exports = router;
