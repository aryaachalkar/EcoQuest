// ═══════════════════════════════════════════════════════════════
//  Lesson Model
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');

const lessonSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Lesson title is required'],
      trim: true,
      maxlength: [120, 'Lesson title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Lesson description is required'],
      trim: true,
      maxlength: [500, 'Lesson description cannot exceed 500 characters'],
    },
    content: {
      type: String, // Can hold HTML or rich text
      required: [true, 'Lesson content is required'],
      trim: true,
    },
    classStandard: {
      type: Number,
      required: [true, 'Class/Standard is required'],
      min: [1, 'Class must be between 1 and 10'],
      max: [10, 'Class must be between 1 and 10'],
      validate: {
        validator: Number.isInteger,
        message: 'Class/Standard must be a whole number',
      },
    },
    icon: {
      type: String, // Emoji or icon identifier for frontend cards
      default: '🌿',
      trim: true,
      maxlength: [16, 'Icon cannot exceed 16 characters'],
    },
  },
  { timestamps: true }
);

// Non-unique index preserves compatibility if legacy duplicate titles exist.
lessonSchema.index({ classStandard: 1, title: 1 });

module.exports = mongoose.model('Lesson', lessonSchema);
