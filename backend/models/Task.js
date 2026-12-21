// ═══════════════════════════════════════════════════════════════
//  Task Model
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [120, 'Task title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Task description is required'],
      trim: true,
      maxlength: [1000, 'Task description cannot exceed 1000 characters'],
    },
    pointsReward: {
      type: Number,
      required: [true, 'Points reward is required'],
      default: 50,
      min: [1, 'Points reward must be at least 1'],
      max: [1000, 'Points reward cannot exceed 1000'],
      validate: {
        validator: Number.isInteger,
        message: 'Points reward must be a whole number',
      },
    },
    difficulty: {
      type: String,
      enum: {
        values: ['easy', 'medium', 'hard'],
        message: 'Difficulty must be easy, medium, or hard',
      },
      default: 'medium',
    },
    icon: {
      type: String,
      default: '🌱',
      trim: true,
      maxlength: [16, 'Icon cannot exceed 16 characters'],
    },
  },
  { timestamps: true }
);

// Speeds up task listing and difficulty filters
taskSchema.index({ difficulty: 1, createdAt: -1 });

module.exports = mongoose.model('Task', taskSchema);
