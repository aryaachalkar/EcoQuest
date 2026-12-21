// ═══════════════════════════════════════════════════════════════
//  Lessons Controller
// ═══════════════════════════════════════════════════════════════

const Lesson = require('../models/Lesson');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/lessons
const getLessons = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.classStandard) {
    filter.classStandard = Number(req.query.classStandard);
  }

  const lessons = await Lesson.find(filter)
    .select('title description classStandard icon createdAt updatedAt')
    .sort({ classStandard: 1, title: 1 })
    .lean();

  const quizzes = await Quiz.find({
    lessonId: { $in: lessons.map((l) => l._id) },
  })
    .select('_id lessonId title pointsPerQuestion questions')
    .lean();

  const quizByLesson = new Map(
    quizzes.map((q) => [
      String(q.lessonId),
      {
        id: q._id,
        title: q.title,
        questionCount: q.questions.length,
        maxPoints: q.questions.length * q.pointsPerQuestion,
      },
    ])
  );

  res.json({
    success: true,
    count: lessons.length,
    lessons: lessons.map((lesson) => ({
      ...lesson,
      quiz: quizByLesson.get(String(lesson._id)) || null,
    })),
  });
});

// GET /api/lessons/:id
const getLessonById = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id).lean();
  if (!lesson) {
    throw new ApiError(404, 'Lesson not found');
  }

  const quiz = await Quiz.findOne({ lessonId: lesson._id })
    .select('_id title pointsPerQuestion questions')
    .lean();

  res.json({
    success: true,
    lesson: {
      ...lesson,
      quiz: quiz
        ? {
            id: quiz._id,
            title: quiz.title,
            questionCount: quiz.questions.length,
            maxPoints: quiz.questions.length * quiz.pointsPerQuestion,
          }
        : null,
    },
  });
});

// POST /api/lessons (teacher / ngo)
const createLesson = asyncHandler(async (req, res) => {
  const { title, description, content, classStandard, icon } = req.body;

  const lesson = await Lesson.create({
    title,
    description,
    content,
    classStandard: Number(classStandard),
    icon: icon || '🌿',
  });

  res.status(201).json({
    success: true,
    message: 'Lesson created successfully',
    lesson,
  });
});

// PUT /api/lessons/:id (teacher / ngo)
const updateLesson = asyncHandler(async (req, res) => {
  const allowedFields = ['title', 'description', 'content', 'classStandard', 'icon'];
  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = field === 'classStandard' ? Number(req.body[field]) : req.body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'No valid lesson fields provided to update');
  }

  const lesson = await Lesson.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!lesson) {
    throw new ApiError(404, 'Lesson not found');
  }

  res.json({
    success: true,
    message: 'Lesson updated successfully',
    lesson,
  });
});

// DELETE /api/lessons/:id (teacher / ngo)
// Rejects deletion with 409 Conflict if any linked quiz has existing attempts.
const deleteLesson = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id).lean();
  if (!lesson) {
    throw new ApiError(404, 'Lesson not found');
  }

  const linkedQuizzes = await Quiz.find({ lessonId: lesson._id }).select('_id').lean();
  const quizIds = linkedQuizzes.map((q) => q._id);

  if (quizIds.length > 0) {
    const attemptCount = await QuizAttempt.countDocuments({ quizId: { $in: quizIds } });
    if (attemptCount > 0) {
      throw new ApiError(
        409,
        'Cannot delete lesson because one or more linked quizzes have existing student attempts'
      );
    }
  }

  const deletedLesson = await Lesson.findByIdAndDelete(lesson._id);
  if (!deletedLesson) {
    throw new ApiError(404, 'Lesson not found');
  }

  let removedQuizzes = 0;
  if (quizIds.length > 0) {
    const quizDeleteResult = await Quiz.deleteMany({ _id: { $in: quizIds } });
    removedQuizzes = quizDeleteResult ? quizDeleteResult.deletedCount || 0 : 0;
  }

  res.json({
    success: true,
    message: 'Lesson deleted successfully',
    removedQuizzes,
  });
});

module.exports = {
  getLessons,
  getLessonById,
  createLesson,
  updateLesson,
  deleteLesson,
};
