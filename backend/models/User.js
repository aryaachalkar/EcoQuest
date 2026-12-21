// ═══════════════════════════════════════════════════════════════
//  User Model
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: [60, 'First name cannot exceed 60 characters'],
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: [60, 'Last name cannot exceed 60 characters'],
    },
    schoolName: {
      type: String,
      required: [true, 'School name is required'],
      trim: true,
      maxlength: [120, 'School name cannot exceed 120 characters'],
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
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [120, 'Email cannot exceed 120 characters'],
      match: [EMAIL_REGEX, 'Please provide a valid email address'],
    },
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [30, 'Roll number cannot exceed 30 characters'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Don't return password in queries by default
    },
    role: {
      type: String,
      enum: {
        values: ['student', 'teacher', 'ngo'],
        message: 'Role must be student, teacher, or ngo',
      },
      default: 'student',
    },
    totalPoints: {
      type: Number,
      default: 0,
      min: [0, 'Total points cannot be negative'],
    },
  },
  { timestamps: true }
);

// Speeds up student leaderboard sorting and rank calculation
userSchema.index({ role: 1, totalPoints: -1, createdAt: 1 });

// ─── Hash password before saving ─────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ─── Compare password method ─────────────────────────────────
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
