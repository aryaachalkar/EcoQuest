// ═══════════════════════════════════════════════════════════════
//  TaskSubmission Model
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');

const taskSubmissionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: [true, 'taskId is required'],
    },
    proofImageUrl: {
      type: String,
      required: [true, 'Proof image is required'],
      trim: true,
    },
    studentNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Student note cannot exceed 300 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'approved', 'rejected'],
        message: 'Status must be pending, approved, or rejected',
      },
      default: 'pending',
    },
    reviewerNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Reviewer note cannot exceed 500 characters'],
      default: '',
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Review queue queries (teacher/NGO dashboard)
taskSubmissionSchema.index({ status: 1, submittedAt: -1 });
// Student submission history queries
taskSubmissionSchema.index({ userId: 1, submittedAt: -1 });
// Duplicate pending/approved submission checks (non-unique so rejected tasks can be resubmitted)
taskSubmissionSchema.index({ userId: 1, taskId: 1, status: 1 });

module.exports = mongoose.model('TaskSubmission', taskSubmissionSchema);
