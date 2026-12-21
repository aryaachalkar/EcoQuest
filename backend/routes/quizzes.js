// ═══════════════════════════════════════════════════════════════
//  Quiz Routes — /api/quizzes
// ═══════════════════════════════════════════════════════════════

const express = require('express');
const { body } = require('express-validator');
const {
  getMyAttempts,
  getQuizByLessonId,
  submitQuiz,
} = require('../controllers/quizController');
const { protect } = require('../middleware/auth');
const { handleValidation, validateObjectId } = require('../middleware/validate');

const router = express.Router();

// Register static path before /:lessonId param route.
router.get('/my-attempts', protect, getMyAttempts);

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

module.exports = router;
