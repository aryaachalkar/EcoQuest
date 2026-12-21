// ═══════════════════════════════════════════════════════════════
//  Tasks & Submissions Controller
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');
const Task = require('../models/Task');
const TaskSubmission = require('../models/TaskSubmission');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { removeUploadedFile, removeUploadedFileByUrl } = require('../utils/fileUtils');
const { runWithTransactionFallback } = require('../utils/transaction');

// GET /api/tasks
const getTasks = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.difficulty) {
    filter.difficulty = req.query.difficulty;
  }

  const tasks = await Task.find(filter).sort({ createdAt: -1 }).lean();

  res.json({
    success: true,
    count: tasks.length,
    tasks,
  });
});

// GET /api/tasks/:id
const getTaskById = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).lean();
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  res.json({ success: true, task });
});

// POST /api/tasks (teacher / ngo)
const createTask = asyncHandler(async (req, res) => {
  const { title, description, pointsReward, difficulty, icon } = req.body;

  const task = await Task.create({
    title,
    description,
    pointsReward: Number(pointsReward),
    difficulty: difficulty || 'medium',
    icon: icon || '🌱',
  });

  res.status(201).json({
    success: true,
    message: 'Task created successfully',
    task,
  });
});

// PUT /api/tasks/:id (teacher / ngo)
const updateTask = asyncHandler(async (req, res) => {
  const allowedFields = ['title', 'description', 'pointsReward', 'difficulty', 'icon'];
  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = field === 'pointsReward' ? Number(req.body[field]) : req.body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'No valid task fields provided to update');
  }

  const task = await Task.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  res.json({
    success: true,
    message: 'Task updated successfully',
    task,
  });
});

// DELETE /api/tasks/:id (teacher / ngo)
// Rejects deletion with 409 Conflict when pending or approved submissions exist.
// Cleans up rejected-only submissions and their proof files explicitly.
const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).lean();
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  const blockingCount = await TaskSubmission.countDocuments({
    taskId: task._id,
    status: { $in: ['pending', 'approved'] },
  });

  if (blockingCount > 0) {
    throw new ApiError(
      409,
      'Cannot delete task while pending or approved submissions exist'
    );
  }

  const rejectedSubmissions = await TaskSubmission.find({
    taskId: task._id,
    status: 'rejected',
  })
    .select('_id proofImageUrl')
    .lean();

  const deletedTask = await Task.findByIdAndDelete(task._id);
  if (!deletedTask) {
    throw new ApiError(404, 'Task not found');
  }

  let removedRejectedSubmissions = 0;
  let removedProofFiles = 0;
  if (rejectedSubmissions.length > 0) {
    const deleteResult = await TaskSubmission.deleteMany({
      _id: { $in: rejectedSubmissions.map((s) => s._id) },
      status: 'rejected',
    });
    removedRejectedSubmissions = deleteResult ? deleteResult.deletedCount || 0 : 0;

    if (removedRejectedSubmissions > 0) {
      const cleanupResults = await Promise.all(
        rejectedSubmissions.map((s) => removeUploadedFileByUrl(s.proofImageUrl))
      );
      removedProofFiles = cleanupResults.filter(Boolean).length;
    }
  }

  res.json({
    success: true,
    message: 'Task deleted successfully',
    removedRejectedSubmissions,
    removedProofFiles,
  });
});

// GET /api/tasks/my-submissions (authenticated)
const getMySubmissions = asyncHandler(async (req, res) => {
  const submissions = await TaskSubmission.find({ userId: req.user._id })
    .populate('taskId', 'title pointsReward difficulty icon')
    .sort({ submittedAt: -1 })
    .lean();

  res.json({
    success: true,
    count: submissions.length,
    submissions,
  });
});

// POST /api/tasks/upload-proof (authenticated)
// Cleans up the uploaded file from disk whenever validation or DB logic fails.
const uploadProof = async (req, res, next) => {
  try {
    const { taskId, notes } = req.body;

    if (!taskId || !mongoose.isValidObjectId(taskId)) {
      removeUploadedFile(req.file);
      throw new ApiError(400, 'A valid taskId is required');
    }

    if (!req.file) {
      throw new ApiError(400, 'Proof image file is required');
    }

    const task = await Task.findById(taskId);
    if (!task) {
      removeUploadedFile(req.file);
      throw new ApiError(404, 'Task not found');
    }

    const existingSubmission = await TaskSubmission.findOne({
      userId: req.user._id,
      taskId,
      status: { $in: ['pending', 'approved'] },
    });

    if (existingSubmission) {
      removeUploadedFile(req.file);
      throw new ApiError(409, 'You have already submitted proof for this task');
    }

    const submission = await TaskSubmission.create({
      userId: req.user._id,
      taskId,
      proofImageUrl: `/uploads/${req.file.filename}`,
      reviewerNote: '',
      status: 'pending',
      ...(typeof notes === 'string' && notes.trim() ? { studentNote: notes.trim().slice(0, 300) } : {}),
    });

    res.status(201).json({
      success: true,
      message: 'Proof uploaded successfully! Awaiting teacher review.',
      submission: {
        id: submission._id,
        taskId: submission.taskId,
        proofImageUrl: submission.proofImageUrl,
        status: submission.status,
        submittedAt: submission.submittedAt,
      },
    });
  } catch (error) {
    removeUploadedFile(req.file);
    next(error);
  }
};

// GET /api/tasks/pending-reviews (teacher / ngo)
const getPendingReviews = asyncHandler(async (req, res) => {
  const allowedStatuses = ['pending', 'approved', 'rejected'];
  const requestedStatus = req.query.status === undefined || req.query.status === ''
    ? 'pending'
    : req.query.status;

  if (!allowedStatuses.includes(requestedStatus)) {
    throw new ApiError(400, 'status must be pending, approved, or rejected');
  }

  const submissions = await TaskSubmission.find({ status: requestedStatus })
    .populate('userId', 'firstName lastName rollNumber schoolName classStandard')
    .populate('taskId', 'title pointsReward difficulty icon')
    .sort({ submittedAt: -1 })
    .lean();

  res.json({
    success: true,
    count: submissions.length,
    submissions,
  });
});

// PUT /api/tasks/review/:submissionId (teacher / ngo)
// Uses an atomic conditional update (status: 'pending') so concurrent reviews
// cannot double-award points. Uses a transaction when supported, or reverts the
// submission back to 'pending' if validation or the XP update fails.
const reviewSubmission = asyncHandler(async (req, res) => {
  const { status, reviewerNote } = req.body;
  const normalizedNote = reviewerNote ? String(reviewerNote).trim() : '';

  const { submission, pointsAwarded } = await runWithTransactionFallback(
    async ({ session, useTransaction }) => {
      const updateOptions = session ? { new: true, session } : { new: true };

      const updatedSubmission = await TaskSubmission.findOneAndUpdate(
        { _id: req.params.submissionId, status: 'pending' },
        {
          status,
          reviewerNote: normalizedNote,
        },
        updateOptions
      ).populate('taskId', 'pointsReward title');

      if (!updatedSubmission) {
        const existingQuery = TaskSubmission.findById(req.params.submissionId);
        const existing = session && typeof existingQuery.session === 'function'
          ? await existingQuery.session(session)
          : await existingQuery;
        if (!existing) {
          throw new ApiError(404, 'Submission not found');
        }
        throw new ApiError(409, 'This submission has already been reviewed');
      }

      const revertSubmission = async () => {
        if (useTransaction) return;
        try {
          await TaskSubmission.findByIdAndUpdate(updatedSubmission._id, {
            status: 'pending',
            reviewerNote: '',
          });
        } catch (rollbackErr) {
          console.error(
            `CRITICAL: Failed to revert submission ${updatedSubmission._id} to pending:`,
            rollbackErr.message
          );
        }
      };

      let awarded = 0;
      if (status === 'approved') {
        if (!updatedSubmission.taskId) {
          await revertSubmission();
          throw new ApiError(
            409,
            'Cannot approve submission because the associated task no longer exists'
          );
        }

        awarded = updatedSubmission.taskId.pointsReward;
        try {
          const updatedUser = await User.findByIdAndUpdate(
            updatedSubmission.userId,
            { $inc: { totalPoints: awarded } },
            updateOptions
          );
          if (!updatedUser) {
            throw new ApiError(404, 'User not found');
          }
        } catch (err) {
          await revertSubmission();
          throw err;
        }
      }

      return { submission: updatedSubmission, pointsAwarded: awarded };
    }
  );

  res.json({
    success: true,
    message: `Submission ${status} successfully`,
    submission: {
      id: submission._id,
      status: submission.status,
      reviewerNote: submission.reviewerNote,
      pointsAwarded,
    },
  });
});

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  getMySubmissions,
  uploadProof,
  getPendingReviews,
  reviewSubmission,
};
