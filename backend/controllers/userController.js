// ═══════════════════════════════════════════════════════════════
//  User & Leaderboard Controller
// ═══════════════════════════════════════════════════════════════

const User = require('../models/User');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const TaskSubmission = require('../models/TaskSubmission');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { formatUser } = require('./authController');

// GET /api/users/me
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const [tasksCompleted, tasksPending, tasksRejected, quizzesCompleted, totalQuizzes, higherRankedCount] =
    await Promise.all([
      TaskSubmission.countDocuments({ userId: user._id, status: 'approved' }),
      TaskSubmission.countDocuments({ userId: user._id, status: 'pending' }),
      TaskSubmission.countDocuments({ userId: user._id, status: 'rejected' }),
      QuizAttempt.countDocuments({ userId: user._id }),
      Quiz.countDocuments(),
      user.role === 'student'
        ? User.countDocuments({ role: 'student', totalPoints: { $gt: user.totalPoints } })
        : Promise.resolve(null),
    ]);

  res.json({
    success: true,
    user: formatUser(user),
    stats: {
      tasksCompleted,
      tasksPending,
      tasksRejected,
      quizzesCompleted,
      totalQuizzes,
      rank: higherRankedCount === null ? null : higherRankedCount + 1,
    },
  });
});

// PUT /api/users/me
// Allowlist only non-privileged profile fields so users cannot alter role or totalPoints.
const updateProfile = asyncHandler(async (req, res) => {
  const updates = {};
  const allowedFields = ['firstName', 'lastName', 'schoolName', 'classStandard'];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = field === 'classStandard' ? Number(req.body[field]) : req.body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'No valid profile fields provided to update');
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  res.json({
    success: true,
    message: 'Profile updated successfully',
    user: formatUser(user),
  });
});

// GET /api/users/leaderboard
const getLeaderboard = asyncHandler(async (req, res) => {
  const filter = { role: 'student' };
  if (req.query.classStandard) {
    filter.classStandard = Number(req.query.classStandard);
  }

  const leaders = await User.find(filter)
    .select('firstName lastName schoolName classStandard totalPoints')
    .sort({ totalPoints: -1, createdAt: 1 })
    .limit(50)
    .lean();

  const userIds = leaders.map((u) => u._id);

  // Aggregate completed tasks and quizzes in two queries instead of N+1.
  const [taskCounts, quizCounts] = await Promise.all([
    TaskSubmission.aggregate([
      { $match: { userId: { $in: userIds }, status: 'approved' } },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]),
    QuizAttempt.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]),
  ]);

  const taskMap = new Map(taskCounts.map((row) => [String(row._id), row.count]));
  const quizMap = new Map(quizCounts.map((row) => [String(row._id), row.count]));

  res.json({
    success: true,
    count: leaders.length,
    leaderboard: leaders.map((user, index) => ({
      rank: index + 1,
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      name: `${user.firstName} ${user.lastName}`,
      schoolName: user.schoolName,
      school: user.schoolName,
      classStandard: user.classStandard,
      totalPoints: user.totalPoints,
      tasksCompleted: taskMap.get(String(user._id)) || 0,
      quizzesCompleted: quizMap.get(String(user._id)) || 0,
    })),
  });
});

module.exports = { getMe, updateProfile, getLeaderboard };
