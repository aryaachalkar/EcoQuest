// ═══════════════════════════════════════════════════════════════
//  Lesson Routes — /api/lessons
// ═══════════════════════════════════════════════════════════════

const express = require('express');
const { body, query } = require('express-validator');
const {
  getLessons,
  getLessonById,
  createLesson,
  updateLesson,
  deleteLesson,
} = require('../controllers/lessonController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation, validateObjectId } = require('../middleware/validate');

const router = express.Router();

router.get(
  '/',
  [
    query('classStandard')
      .optional()
      .isInt({ min: 1, max: 10 })
      .withMessage('classStandard filter must be between 1 and 10'),
    handleValidation,
  ],
  getLessons
);

router.get('/:id', validateObjectId('id'), getLessonById);

router.post(
  '/',
  protect,
  authorize('teacher', 'ngo'),
  [
    body('title').trim().notEmpty().withMessage('Lesson title is required'),
    body('description').trim().notEmpty().withMessage('Lesson description is required'),
    body('content').trim().notEmpty().withMessage('Lesson content is required'),
    body('classStandard')
      .isInt({ min: 1, max: 10 })
      .withMessage('Class must be between 1 and 10'),
    body('icon').optional().trim(),
    handleValidation,
  ],
  createLesson
);

router.put(
  '/:id',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('id'),
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
    body('content').optional().trim().notEmpty().withMessage('Content cannot be empty'),
    body('classStandard')
      .optional()
      .isInt({ min: 1, max: 10 })
      .withMessage('Class must be between 1 and 10'),
    body('icon').optional().trim(),
    handleValidation,
  ],
  updateLesson
);

router.delete(
  '/:id',
  protect,
  authorize('teacher', 'ngo'),
  validateObjectId('id'),
  deleteLesson
);

module.exports = router;
