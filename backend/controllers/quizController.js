// ═══════════════════════════════════════════════════════════════
//  Quizzes Controller
// ═══════════════════════════════════════════════════════════════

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

module.exports = { getMyAttempts, getQuizByLessonId, submitQuiz };
