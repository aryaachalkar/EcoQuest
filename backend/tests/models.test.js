const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const User = require('../models/User');
const Lesson = require('../models/Lesson');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const Task = require('../models/Task');
const TaskSubmission = require('../models/TaskSubmission');
const {
  SEED_USERS,
  SEED_LESSONS,
  SEED_QUIZZES,
  SEED_TASKS,
  SEED_QUIZ_ATTEMPTS,
  SEED_TASK_SUBMISSIONS,
} = require('../seed');

const sampleObjectId = () => new mongoose.Types.ObjectId();

describe('User model validation & indexes', () => {
  it('accepts a valid student document', () => {
    const user = new User({
      firstName: 'Aarav',
      lastName: 'Sharma',
      schoolName: 'Pune Municipal High School',
      classStandard: 7,
      email: 'AARAV@SCHOOL.EDU',
      rollNumber: 'roll2025001',
      password: 'password123',
      role: 'student',
      totalPoints: 100,
    });
    assert.equal(user.validateSync(), undefined);
    assert.equal(user.email, 'aarav@school.edu');
    assert.equal(user.rollNumber, 'ROLL2025001');
  });

  it('rejects invalid email, decimal classStandard, short password, invalid role, and negative points', () => {
    const user = new User({
      firstName: 'Test',
      lastName: 'User',
      schoolName: 'School',
      classStandard: 7.5,
      email: 'not-an-email',
      rollNumber: 'R1',
      password: 'short',
      role: 'admin',
      totalPoints: -10,
    });
    const err = user.validateSync();
    assert.ok(err);
    assert.ok(err.errors.email);
    assert.ok(err.errors.classStandard);
    assert.ok(err.errors.password);
    assert.ok(err.errors.role);
    assert.ok(err.errors.totalPoints);
  });

  it('defines leaderboard index on { role, totalPoints, createdAt }', () => {
    const indexes = User.schema.indexes();
    assert.ok(indexes.some(([fields]) => fields.role === 1 && fields.totalPoints === -1 && fields.createdAt === 1));
  });
});

describe('Lesson model validation & indexes', () => {
  it('accepts a valid lesson document', () => {
    const lesson = new Lesson({
      title: 'Forests: Our Lifeline',
      description: 'Learn about forests.',
      content: '<p>Forest content</p>',
      classStandard: 7,
    });
    assert.equal(lesson.validateSync(), undefined);
    assert.equal(lesson.icon, '🌿');
  });

  it('rejects out-of-range classStandard and overly long title', () => {
    const lesson = new Lesson({
      title: 'x'.repeat(121),
      description: 'Desc',
      content: 'Content',
      classStandard: 12,
    });
    const err = lesson.validateSync();
    assert.ok(err.errors.title);
    assert.ok(err.errors.classStandard);
  });

  it('defines index on { classStandard, title }', () => {
    const indexes = Lesson.schema.indexes();
    assert.ok(indexes.some(([fields]) => fields.classStandard === 1 && fields.title === 1));
  });
});

describe('Quiz model validation & indexes', () => {
  it('accepts a valid quiz where correctAnswer is inside options', () => {
    const quiz = new Quiz({
      lessonId: sampleObjectId(),
      title: 'Forests Quiz',
      pointsPerQuestion: 10,
      questions: [
        {
          questionText: 'What is deforestation?',
          options: ['Planting trees', 'Clearing forests'],
          correctAnswer: 'Clearing forests',
        },
      ],
    });
    assert.equal(quiz.validateSync(), undefined);
  });

  it('rejects correctAnswer not present in options and fewer than 2 options', () => {
    const quiz = new Quiz({
      lessonId: sampleObjectId(),
      title: 'Bad Quiz',
      pointsPerQuestion: 0,
      questions: [
        {
          questionText: 'Q1',
          options: ['Only one'],
          correctAnswer: 'Missing',
        },
      ],
    });
    const err = quiz.validateSync();
    assert.ok(err.errors.pointsPerQuestion);
    assert.ok(err.errors['questions.0.options']);
    assert.ok(err.errors['questions.0.correctAnswer']);
  });

  it('defines index on { lessonId }', () => {
    const indexes = Quiz.schema.indexes();
    assert.ok(indexes.some(([fields]) => fields.lessonId === 1));
  });
});

describe('QuizAttempt model validation & indexes', () => {
  it('accepts a valid quiz attempt', () => {
    const attempt = new QuizAttempt({
      userId: sampleObjectId(),
      quizId: sampleObjectId(),
      score: 80,
      totalQuestions: 5,
      correctAnswers: 4,
      pointsEarned: 40,
    });
    assert.equal(attempt.validateSync(), undefined);
  });

  it('rejects score > 100 and correctAnswers > totalQuestions', () => {
    const attempt = new QuizAttempt({
      userId: sampleObjectId(),
      quizId: sampleObjectId(),
      score: 120,
      totalQuestions: 3,
      correctAnswers: 5,
      pointsEarned: -1,
    });
    const err = attempt.validateSync();
    assert.ok(err.errors.score);
    assert.ok(err.errors.correctAnswers);
    assert.ok(err.errors.pointsEarned);
  });

  it('keeps unique { userId, quizId } index and adds history index', () => {
    const indexes = QuizAttempt.schema.indexes();
    assert.ok(indexes.some(([fields, opts]) => fields.userId === 1 && fields.quizId === 1 && opts.unique === true));
    assert.ok(indexes.some(([fields]) => fields.userId === 1 && fields.createdAt === -1));
  });
});

describe('Task model validation & indexes', () => {
  it('accepts a valid task', () => {
    const task = new Task({
      title: 'Plant a sapling',
      description: 'Plant and photograph a sapling.',
      pointsReward: 100,
      difficulty: 'easy',
    });
    assert.equal(task.validateSync(), undefined);
  });

  it('rejects invalid difficulty and pointsReward bounds', () => {
    const task = new Task({
      title: 'Task',
      description: 'Desc',
      pointsReward: 1500,
      difficulty: 'impossible',
    });
    const err = task.validateSync();
    assert.ok(err.errors.pointsReward);
    assert.ok(err.errors.difficulty);
  });

  it('defines index on { difficulty, createdAt }', () => {
    const indexes = Task.schema.indexes();
    assert.ok(indexes.some(([fields]) => fields.difficulty === 1 && fields.createdAt === -1));
  });
});

describe('TaskSubmission model validation & indexes', () => {
  it('accepts a valid submission with studentNote and defaults', () => {
    const sub = new TaskSubmission({
      userId: sampleObjectId(),
      taskId: sampleObjectId(),
      proofImageUrl: '/uploads/test.png',
      studentNote: 'Planted near the school garden.',
    });
    assert.equal(sub.validateSync(), undefined);
    assert.equal(sub.status, 'pending');
    assert.equal(sub.studentNote, 'Planted near the school garden.');
    assert.equal(sub.reviewerNote, '');
  });

  it('rejects overly long studentNote/reviewerNote and invalid status', () => {
    const sub = new TaskSubmission({
      userId: sampleObjectId(),
      taskId: sampleObjectId(),
      proofImageUrl: '/uploads/test.png',
      studentNote: 'a'.repeat(301),
      reviewerNote: 'b'.repeat(501),
      status: 'verified',
    });
    const err = sub.validateSync();
    assert.ok(err.errors.studentNote);
    assert.ok(err.errors.reviewerNote);
    assert.ok(err.errors.status);
  });

  it('defines queue, user history, and duplicate-check indexes', () => {
    const indexes = TaskSubmission.schema.indexes();
    assert.ok(indexes.some(([fields]) => fields.status === 1 && fields.submittedAt === -1));
    assert.ok(indexes.some(([fields]) => fields.userId === 1 && fields.submittedAt === -1));
    assert.ok(indexes.some(([fields]) => fields.userId === 1 && fields.taskId === 1 && fields.status === 1));
  });
});

describe('Seed data integrity', () => {
  it('has valid users across student, teacher, and ngo roles with unique emails and roll numbers', () => {
    const emails = new Set();
    const rolls = new Set();
    const roles = new Set();

    for (const u of SEED_USERS) {
      const doc = new User(u);
      assert.equal(doc.validateSync(), undefined, `Invalid seed user: ${u.email}`);
      assert.equal(emails.has(doc.email), false, `Duplicate email: ${doc.email}`);
      assert.equal(rolls.has(doc.rollNumber), false, `Duplicate rollNumber: ${doc.rollNumber}`);
      emails.add(doc.email);
      rolls.add(doc.rollNumber);
      roles.add(doc.role);
    }

    assert.ok(roles.has('student'));
    assert.ok(roles.has('teacher'));
    assert.ok(roles.has('ngo'));
  });

  it('has valid lessons, quizzes, tasks, attempts, and submissions with intact references', () => {
    const lessonTitles = new Set(SEED_LESSONS.map((l) => l.title));
    const userEmails = new Set(SEED_USERS.map((u) => u.email.toLowerCase()));
    const quizTitles = new Set(SEED_QUIZZES.map((q) => q.title));
    const taskTitles = new Set(SEED_TASKS.map((t) => t.title));

    for (const l of SEED_LESSONS) {
      assert.equal(new Lesson(l).validateSync(), undefined, `Invalid lesson: ${l.title}`);
    }

    for (const q of SEED_QUIZZES) {
      assert.ok(lessonTitles.has(q.lessonTitle), `Missing lesson for quiz: ${q.title}`);
      const doc = new Quiz({ ...q, lessonId: sampleObjectId() });
      assert.equal(doc.validateSync(), undefined, `Invalid quiz: ${q.title}`);
    }

    for (const t of SEED_TASKS) {
      assert.equal(new Task(t).validateSync(), undefined, `Invalid task: ${t.title}`);
    }

    for (const a of SEED_QUIZ_ATTEMPTS) {
      assert.ok(userEmails.has(a.userEmail.toLowerCase()), `Missing user for attempt: ${a.userEmail}`);
      assert.ok(quizTitles.has(a.quizTitle), `Missing quiz for attempt: ${a.quizTitle}`);
      const doc = new QuizAttempt({
        userId: sampleObjectId(),
        quizId: sampleObjectId(),
        score: Math.round((a.correctAnswers / a.totalQuestions) * 100),
        totalQuestions: a.totalQuestions,
        correctAnswers: a.correctAnswers,
        pointsEarned: a.pointsEarned,
      });
      assert.equal(doc.validateSync(), undefined);
    }

    for (const s of SEED_TASK_SUBMISSIONS) {
      assert.ok(userEmails.has(s.userEmail.toLowerCase()), `Missing user for submission: ${s.userEmail}`);
      assert.ok(taskTitles.has(s.taskTitle), `Missing task for submission: ${s.taskTitle}`);
      const doc = new TaskSubmission({
        userId: sampleObjectId(),
        taskId: sampleObjectId(),
        proofImageUrl: s.proofImageUrl,
        studentNote: s.studentNote,
        status: s.status,
        reviewerNote: s.reviewerNote,
      });
      assert.equal(doc.validateSync(), undefined);
    }
  });
});
