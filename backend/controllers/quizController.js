// ═══════════════════════════════════════════════════════════════
//  Quizzes Controller
// ═══════════════════════════════════════════════════════════════

const Lesson = require('../models/Lesson');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { runWithTransactionFallback } = require('../utils/transaction');

// GET /api/quizzes/my-attempts (authenticated)
const getMyAttempts = asyncHandler(async (req, res) => {
  const attempts = await QuizAttempt.find({ userId: req.user._id })
    .populate({
      path: 'quizId',
      select: 'title lessonId pointsPerQuestion',
      populate: { path: 'lessonId', select: 'title icon classStandard' },
    })
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    count: attempts.length,
    attempts,
  });
});

// GET /api/quizzes/:lessonId
const getQuizByLessonId = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOne({ lessonId: req.params.lessonId }).lean();
  if (!quiz) {
    throw new ApiError(404, 'No quiz found for this lesson');
  }

  // Strip correctAnswer so students cannot read answers from the API response.
  const sanitizedQuestions = quiz.questions.map((q) => ({
    _id: q._id,
    questionText: q.questionText,
    options: q.options,
  }));

  res.json({
    success: true,
    quiz: {
      _id: quiz._id,
      title: quiz.title,
      lessonId: quiz.lessonId,
      pointsPerQuestion: quiz.pointsPerQuestion,
      totalQuestions: quiz.questions.length,
      questions: sanitizedQuestions,
    },
  });
});

// POST /api/quizzes/submit (authenticated)
const submitQuiz = asyncHandler(async (req, res) => {
  const { quizId, answers } = req.body;

  const existingAttempt = await QuizAttempt.findOne({
    userId: req.user._id,
    quizId,
  });

  if (existingAttempt) {
    return res.status(409).json({
      success: false,
      message: 'You have already attempted this quiz',
      previousScore: existingAttempt.score,
      pointsEarned: existingAttempt.pointsEarned,
    });
  }

  const quiz = await Quiz.findById(quizId);
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const answerMap = new Map(
    answers.map((a) => [String(a.questionId), a.selectedAnswer])
  );

  let correctCount = 0;
  const results = quiz.questions.map((question) => {
    const studentAnswer = answerMap.get(String(question._id)) ?? null;
    const isCorrect = studentAnswer !== null && studentAnswer === question.correctAnswer;
    if (isCorrect) correctCount += 1;

    return {
      questionId: question._id,
      questionText: question.questionText,
      correctAnswer: question.correctAnswer,
      studentAnswer,
      isCorrect,
    };
  });

  const totalQuestions = quiz.questions.length;
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  const pointsEarned = correctCount * quiz.pointsPerQuestion;

  // Use a transaction when supported (replica set / Atlas); otherwise compensate
  // by deleting the attempt if awarding XP fails so students are not locked out.
  const updatedUser = await runWithTransactionFallback(async ({ session, useTransaction }) => {
    const createOptions = session ? { session } : undefined;
    const updateOptions = session ? { new: true, session } : { new: true };

    const createdDocs = await QuizAttempt.create(
      [
        {
          userId: req.user._id,
          quizId,
          score: scorePercent,
          totalQuestions,
          correctAnswers: correctCount,
          pointsEarned,
        },
      ],
      createOptions
    );
    const createdAttempt = Array.isArray(createdDocs) ? createdDocs[0] : createdDocs;

    try {
      const nextUser = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { totalPoints: pointsEarned } },
        updateOptions
      ).select('totalPoints');

      if (!nextUser) {
        throw new ApiError(404, 'User not found');
      }
      return nextUser;
    } catch (err) {
      if (!useTransaction && createdAttempt && createdAttempt._id) {
        try {
          await QuizAttempt.findByIdAndDelete(createdAttempt._id);
        } catch (rollbackErr) {
          console.error(
            `CRITICAL: Failed to roll back quiz attempt ${createdAttempt._id} for user ${req.user._id}:`,
            rollbackErr.message
          );
        }
      }
      throw err;
    }
  });

  res.status(201).json({
    success: true,
    message: `Quiz completed! You scored ${scorePercent}%`,
    score: scorePercent,
    correctAnswers: correctCount,
    totalQuestions,
    pointsEarned,
    totalPoints: updatedUser ? updatedUser.totalPoints : undefined,
    results,
  });
});

// GET /api/quizzes/manage/:lessonId (teacher / ngo — includes correctAnswer for editing)
const getQuizForManagement = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOne({ lessonId: req.params.lessonId }).lean();
  if (!quiz) {
    throw new ApiError(404, 'No quiz found for this lesson');
  }
  res.json({ success: true, quiz });
});

function normalizeQuestions(rawQuestions) {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    throw new ApiError(400, 'At least 1 question is required');
  }

  return rawQuestions.map((q, index) => {
    const questionText = typeof q?.questionText === 'string' ? q.questionText.trim() : '';
    const options = Array.isArray(q?.options)
      ? q.options.map((opt) => (typeof opt === 'string' ? opt.trim() : '')).filter(Boolean)
      : [];
    const correctAnswer = typeof q?.correctAnswer === 'string' ? q.correctAnswer.trim() : '';

    if (!questionText) {
      throw new ApiError(400, `Question ${index + 1}: questionText is required`);
    }
    if (options.length < 2) {
      throw new ApiError(400, `Question ${index + 1}: at least 2 non-empty options are required`);
    }
    if (!correctAnswer || !options.includes(correctAnswer)) {
      throw new ApiError(
        400,
        `Question ${index + 1}: correctAnswer must match one of the provided options`
      );
    }

    return { questionText, options, correctAnswer };
  });
}

// POST /api/quizzes (teacher / ngo)
const createQuiz = asyncHandler(async (req, res) => {
  const { lessonId, title, pointsPerQuestion, questions } = req.body;

  const lesson = await Lesson.findById(lessonId).select('_id').lean();
  if (!lesson) {
    throw new ApiError(404, 'Referenced lesson not found');
  }

  const existing = await Quiz.findOne({ lessonId }).select('_id').lean();
  if (existing) {
    throw new ApiError(409, 'A quiz already exists for this lesson. Edit the existing quiz instead.');
  }

  const normalizedQuestions = normalizeQuestions(questions);
  const quiz = await Quiz.create({
    lessonId,
    title: String(title).trim(),
    pointsPerQuestion: pointsPerQuestion !== undefined ? Number(pointsPerQuestion) : 10,
    questions: normalizedQuestions,
  });

  res.status(201).json({
    success: true,
    message: 'Quiz created successfully',
    quiz,
  });
});

// PUT /api/quizzes/:id (teacher / ngo)
const updateQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const updates = {};
  if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
  if (req.body.pointsPerQuestion !== undefined) {
    updates.pointsPerQuestion = Number(req.body.pointsPerQuestion);
  }
  if (req.body.questions !== undefined) {
    const attemptCount = await QuizAttempt.countDocuments({ quizId: quiz._id });
    if (attemptCount > 0) {
      throw new ApiError(
        409,
        'Cannot replace questions on a quiz that already has student attempts'
      );
    }
    updates.questions = normalizeQuestions(req.body.questions);
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'No valid quiz fields provided to update');
  }

  const updated = await Quiz.findByIdAndUpdate(quiz._id, updates, {
    new: true,
    runValidators: true,
  });

  res.json({
    success: true,
    message: 'Quiz updated successfully',
    quiz: updated,
  });
});

// DELETE /api/quizzes/:id (teacher / ngo)
const deleteQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id).select('_id').lean();
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const attemptCount = await QuizAttempt.countDocuments({ quizId: quiz._id });
  if (attemptCount > 0) {
    throw new ApiError(409, 'Cannot delete quiz because student attempts already exist');
  }

  await Quiz.findByIdAndDelete(quiz._id);
  res.json({
    success: true,
    message: 'Quiz deleted successfully',
  });
});

module.exports = {
  getMyAttempts,
  getQuizByLessonId,
  getQuizForManagement,
  submitQuiz,
  createQuiz,
  updateQuiz,
  deleteQuiz,
};
