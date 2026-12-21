// ═══════════════════════════════════════════════════════════════
//  Quiz Model
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  questionText: {
    type: String,
    required: [true, 'Question text is required'],
    trim: true,
  },
  options: {
    type: [
      {
        type: String,
        trim: true,
      },
    ],
    required: [true, 'Question options are required'],
    validate: {
      validator: (arr) =>
        Array.isArray(arr) && arr.length >= 2 && arr.every((opt) => typeof opt === 'string' && opt.trim().length > 0),
      message: 'At least 2 non-empty options are required',
    },
  },
  correctAnswer: {
    type: String,
    required: [true, 'Correct answer is required'],
    trim: true,
    validate: {
      validator(value) {
        return Array.isArray(this.options) && this.options.includes(value);
      },
      message: 'Correct answer must match one of the provided options',
    },
  },
});

const quizSchema = new mongoose.Schema(
  {
    lessonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lesson',
      required: [true, 'lessonId is required'],
    },
    title: {
      type: String,
      required: [true, 'Quiz title is required'],
      trim: true,
      maxlength: [120, 'Quiz title cannot exceed 120 characters'],
    },
    pointsPerQuestion: {
      type: Number,
      default: 10,
      min: [1, 'Points per question must be at least 1'],
      max: [100, 'Points per question cannot exceed 100'],
      validate: {
        validator: Number.isInteger,
        message: 'Points per question must be a whole number',
      },
    },
    questions: {
      type: [questionSchema],
      required: [true, 'Questions are required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: 'At least 1 question is required',
      },
    },
  },
  { timestamps: true }
);

// Speeds up quiz lookups by lessonId (non-unique for legacy data compatibility)
quizSchema.index({ lessonId: 1 });

module.exports = mongoose.model('Quiz', quizSchema);
