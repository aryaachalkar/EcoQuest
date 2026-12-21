// ═══════════════════════════════════════════════════════════════
//  QuizAttempt Model — tracks which quizzes a user has completed
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
    },
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: [true, 'quizId is required'],
    },
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [0, 'Score cannot be less than 0'],
      max: [100, 'Score cannot exceed 100'],
    },
    totalQuestions: {
      type: Number,
      required: [true, 'totalQuestions is required'],
      min: [1, 'totalQuestions must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'totalQuestions must be a whole number',
      },
    },
    correctAnswers: {
      type: Number,
      required: [true, 'correctAnswers is required'],
      min: [0, 'correctAnswers cannot be negative'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'correctAnswers must be a whole number',
        },
        {
          validator(value) {
            return typeof this.totalQuestions !== 'number' || value <= this.totalQuestions;
          },
          message: 'correctAnswers cannot exceed totalQuestions',
        },
      ],
    },
    pointsEarned: {
      type: Number,
      required: [true, 'pointsEarned is required'],
      min: [0, 'pointsEarned cannot be negative'],
    },
  },
  { timestamps: true }
);

// Prevent duplicate attempts on the same quiz
quizAttemptSchema.index({ userId: 1, quizId: 1 }, { unique: true });
// Speeds up user attempt history queries
quizAttemptSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('QuizAttempt', quizAttemptSchema);
