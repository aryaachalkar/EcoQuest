const fs = require('node:fs');
const path = require('node:path');
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const Lesson = require('../models/Lesson');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const Task = require('../models/Task');
const TaskSubmission = require('../models/TaskSubmission');
const User = require('../models/User');

const { deleteLesson } = require('../controllers/lessonController');
const { submitQuiz } = require('../controllers/quizController');
const { deleteTask, getPendingReviews, reviewSubmission } = require('../controllers/taskController');
const { UPLOADS_DIR, removeUploadedFileByUrl } = require('../utils/fileUtils');
const { runWithTransactionFallback } = require('../utils/transaction');

function invokeHandler(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ statusCode: this.statusCode, body });
      },
    };
    handler(req, res, (err) => {
      if (err) reject(err);
    });
  });
}

function makeLeanChain(value) {
  return {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    lean: async () => value,
  };
}

function stubTransactionSupport({ failUnsupported = false } = {}) {
  const originalReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
  const originalStartSession = mongoose.startSession;
  let transactionRuns = 0;
  let ended = 0;
  const fakeSession = { id: 'fake-session' };

  Object.defineProperty(mongoose.connection, 'readyState', {
    configurable: true,
    get: () => 1,
  });

  mongoose.startSession = async () => ({
    withTransaction: async (fn) => {
      transactionRuns += 1;
      if (failUnsupported) {
        const err = new Error('Transaction numbers are only allowed on a replica set member or mongos');
        err.code = 20;
        throw err;
      }
      return fn();
    },
    endSession: async () => {
      ended += 1;
    },
  });

  return {
    fakeSession,
    getCounts: () => ({ transactionRuns, ended }),
    restore() {
      if (originalReadyState) {
        Object.defineProperty(mongoose.connection, 'readyState', originalReadyState);
      } else {
        delete mongoose.connection.readyState;
      }
      mongoose.startSession = originalStartSession;
    },
  };
}

describe('removeUploadedFileByUrl', () => {
  it('deletes a valid file inside UPLOADS_DIR and returns false for missing files', async () => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filename = `phase3-test-${Date.now()}-${Math.round(Math.random() * 1e6)}.png`;
    const filePath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(filePath, 'test-image');

    try {
      const deleted = await removeUploadedFileByUrl(`/uploads/${filename}`);
      assert.equal(deleted, true);
      assert.equal(fs.existsSync(filePath), false);

      const deletedAgain = await removeUploadedFileByUrl(`/uploads/${filename}`);
      assert.equal(deletedAgain, false);
    } finally {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  });

  it('rejects traversal, encoded traversal, backslashes, null bytes, queries, and external URLs', async () => {
    const outsideFile = path.resolve(UPLOADS_DIR, '..', 'phase3-outside-guard.txt');
    const badInputs = [
      '',
      null,
      undefined,
      'https://example.com/uploads/image.png',
      '/other/image.png',
      '/uploads/',
      '/uploads/../server.js',
      '/uploads/%2e%2e%2fserver.js',
      '/uploads/sub/../../server.js',
      '/uploads/a\\b.png',
      '/uploads/file.png\0.jpg',
      '/uploads/file.png?v=1',
      '/uploads/file.png#hash',
      '/uploads/%E0%A4%A',
    ];

    fs.writeFileSync(outsideFile, 'keep-me');
    try {
      for (const bad of badInputs) {
        assert.equal(await removeUploadedFileByUrl(bad), false, `Expected rejection for ${String(bad)}`);
      }
      assert.equal(await removeUploadedFileByUrl('/uploads/../phase3-outside-guard.txt'), false);
      assert.equal(fs.existsSync(outsideFile), true);
    } finally {
      if (fs.existsSync(outsideFile)) fs.unlinkSync(outsideFile);
    }
  });
});

describe('deleteTask Option A guard', () => {
  it('returns 404 when task does not exist', async () => {
    const origFindById = Task.findById;
    Task.findById = () => makeLeanChain(null);

    try {
      await assert.rejects(
        () => invokeHandler(deleteTask, { params: { id: '507f1f77bcf86cd799439011' } }),
        (err) => err.statusCode === 404
      );
    } finally {
      Task.findById = origFindById;
    }
  });

  it('returns 409 Conflict when pending or approved submissions exist', async () => {
    const origFindById = Task.findById;
    const origCount = TaskSubmission.countDocuments;
    const origDeleteTask = Task.findByIdAndDelete;
    const origDeleteMany = TaskSubmission.deleteMany;
    let deletedCalled = false;

    Task.findById = () => makeLeanChain({ _id: '507f1f77bcf86cd799439011', title: 'Tree Planting' });
    TaskSubmission.countDocuments = async () => 2;
    Task.findByIdAndDelete = async () => {
      deletedCalled = true;
    };
    TaskSubmission.deleteMany = async () => {
      deletedCalled = true;
    };

    try {
      await assert.rejects(
        () => invokeHandler(deleteTask, { params: { id: '507f1f77bcf86cd799439011' } }),
        (err) => err.statusCode === 409 && /pending or approved/i.test(err.message)
      );
      assert.equal(deletedCalled, false);
    } finally {
      Task.findById = origFindById;
      TaskSubmission.countDocuments = origCount;
      Task.findByIdAndDelete = origDeleteTask;
      TaskSubmission.deleteMany = origDeleteMany;
    }
  });

  it('deletes rejected-only submissions and their proof files when deleting a task', async () => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filename = `phase3-rejected-${Date.now()}.png`;
    const filePath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(filePath, 'rejected-proof');

    const origFindById = Task.findById;
    const origCount = TaskSubmission.countDocuments;
    const origFindSubs = TaskSubmission.find;
    const origDeleteTask = Task.findByIdAndDelete;
    const origDeleteMany = TaskSubmission.deleteMany;

    Task.findById = () => makeLeanChain({ _id: '507f1f77bcf86cd799439011', title: 'Old Task' });
    TaskSubmission.countDocuments = async () => 0;
    TaskSubmission.find = () =>
      makeLeanChain([{ _id: 'sub1', proofImageUrl: `/uploads/${filename}` }]);
    Task.findByIdAndDelete = async () => ({ _id: '507f1f77bcf86cd799439011' });
    TaskSubmission.deleteMany = async () => ({ deletedCount: 1 });

    try {
      const { statusCode, body } = await invokeHandler(deleteTask, {
        params: { id: '507f1f77bcf86cd799439011' },
      });
      assert.equal(statusCode, 200);
      assert.equal(body.removedRejectedSubmissions, 1);
      assert.equal(body.removedProofFiles, 1);
      assert.equal(fs.existsSync(filePath), false);
    } finally {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      Task.findById = origFindById;
      TaskSubmission.countDocuments = origCount;
      TaskSubmission.find = origFindSubs;
      Task.findByIdAndDelete = origDeleteTask;
      TaskSubmission.deleteMany = origDeleteMany;
    }
  });

  it('does not delete proof files if deleting rejected submissions fails', async () => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filename = `phase3-keep-${Date.now()}.png`;
    const filePath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(filePath, 'keep-proof');

    const origFindById = Task.findById;
    const origCount = TaskSubmission.countDocuments;
    const origFindSubs = TaskSubmission.find;
    const origDeleteTask = Task.findByIdAndDelete;
    const origDeleteMany = TaskSubmission.deleteMany;

    Task.findById = () => makeLeanChain({ _id: '507f1f77bcf86cd799439011' });
    TaskSubmission.countDocuments = async () => 0;
    TaskSubmission.find = () =>
      makeLeanChain([{ _id: 'sub1', proofImageUrl: `/uploads/${filename}` }]);
    Task.findByIdAndDelete = async () => ({ _id: '507f1f77bcf86cd799439011' });
    TaskSubmission.deleteMany = async () => {
      throw new Error('DB deleteMany failed');
    };

    try {
      await assert.rejects(
        () => invokeHandler(deleteTask, { params: { id: '507f1f77bcf86cd799439011' } }),
        /DB deleteMany failed/
      );
      assert.equal(fs.existsSync(filePath), true);
    } finally {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      Task.findById = origFindById;
      TaskSubmission.countDocuments = origCount;
      TaskSubmission.find = origFindSubs;
      Task.findByIdAndDelete = origDeleteTask;
      TaskSubmission.deleteMany = origDeleteMany;
    }
  });
});

describe('deleteLesson Option A guard', () => {
  it('returns 409 Conflict when linked quiz has existing attempts', async () => {
    const origFindLesson = Lesson.findById;
    const origFindQuiz = Quiz.find;
    const origCountAttempts = QuizAttempt.countDocuments;
    const origDeleteLesson = Lesson.findByIdAndDelete;
    const origDeleteQuiz = Quiz.deleteMany;
    let deletedCalled = false;

    Lesson.findById = () => makeLeanChain({ _id: 'lesson1' });
    Quiz.find = () => makeLeanChain([{ _id: 'quiz1' }]);
    QuizAttempt.countDocuments = async () => 3;
    Lesson.findByIdAndDelete = async () => {
      deletedCalled = true;
    };
    Quiz.deleteMany = async () => {
      deletedCalled = true;
    };

    try {
      await assert.rejects(
        () => invokeHandler(deleteLesson, { params: { id: 'lesson1' } }),
        (err) => err.statusCode === 409 && /existing student attempts/i.test(err.message)
      );
      assert.equal(deletedCalled, false);
    } finally {
      Lesson.findById = origFindLesson;
      Quiz.find = origFindQuiz;
      QuizAttempt.countDocuments = origCountAttempts;
      Lesson.findByIdAndDelete = origDeleteLesson;
      Quiz.deleteMany = origDeleteQuiz;
    }
  });

  it('deletes lesson and unattempted linked quizzes when no attempts exist', async () => {
    const origFindLesson = Lesson.findById;
    const origFindQuiz = Quiz.find;
    const origCountAttempts = QuizAttempt.countDocuments;
    const origDeleteLesson = Lesson.findByIdAndDelete;
    const origDeleteQuiz = Quiz.deleteMany;

    Lesson.findById = () => makeLeanChain({ _id: 'lesson1' });
    Quiz.find = () => makeLeanChain([{ _id: 'quiz1' }]);
    QuizAttempt.countDocuments = async () => 0;
    Lesson.findByIdAndDelete = async () => ({ _id: 'lesson1' });
    Quiz.deleteMany = async () => ({ deletedCount: 1 });

    try {
      const { statusCode, body } = await invokeHandler(deleteLesson, {
        params: { id: 'lesson1' },
      });
      assert.equal(statusCode, 200);
      assert.equal(body.removedQuizzes, 1);
    } finally {
      Lesson.findById = origFindLesson;
      Quiz.find = origFindQuiz;
      QuizAttempt.countDocuments = origCountAttempts;
      Lesson.findByIdAndDelete = origDeleteLesson;
      Quiz.deleteMany = origDeleteQuiz;
    }
  });
});

describe('submitQuiz XP safeguards', () => {
  const baseQuiz = {
    _id: 'quiz1',
    pointsPerQuestion: 10,
    questions: [
      { _id: 'q1', questionText: 'Q1', correctAnswer: 'A' },
      { _id: 'q2', questionText: 'Q2', correctAnswer: 'B' },
    ],
  };

  it('rolls back QuizAttempt if awarding XP fails in non-transactional mode', async () => {
    const origFindOne = QuizAttempt.findOne;
    const origFindQuiz = Quiz.findById;
    const origCreate = QuizAttempt.create;
    const origDeleteAttempt = QuizAttempt.findByIdAndDelete;
    const origUpdateUser = User.findByIdAndUpdate;
    const deletedIds = [];

    QuizAttempt.findOne = async () => null;
    Quiz.findById = async () => baseQuiz;
    QuizAttempt.create = async (docs) => [{ _id: 'attempt-rollback-1', ...docs[0] }];
    QuizAttempt.findByIdAndDelete = async (id) => {
      deletedIds.push(id);
    };
    User.findByIdAndUpdate = () => ({
      select: async () => {
        throw new Error('XP update failed');
      },
    });

    try {
      await assert.rejects(
        () =>
          invokeHandler(submitQuiz, {
            user: { _id: 'user1' },
            body: {
              quizId: 'quiz1',
              answers: [
                { questionId: 'q1', selectedAnswer: 'A' },
                { questionId: 'q2', selectedAnswer: 'C' },
              ],
            },
          }),
        /XP update failed/
      );
      assert.deepEqual(deletedIds, ['attempt-rollback-1']);
    } finally {
      QuizAttempt.findOne = origFindOne;
      Quiz.findById = origFindQuiz;
      QuizAttempt.create = origCreate;
      QuizAttempt.findByIdAndDelete = origDeleteAttempt;
      User.findByIdAndUpdate = origUpdateUser;
    }
  });

  it('uses a transaction session when connected and awards XP cleanly', async () => {
    const tx = stubTransactionSupport();
    const origFindOne = QuizAttempt.findOne;
    const origFindQuiz = Quiz.findById;
    const origCreate = QuizAttempt.create;
    const origUpdateUser = User.findByIdAndUpdate;
    let createOpts;
    let updateOpts;

    QuizAttempt.findOne = async () => null;
    Quiz.findById = async () => baseQuiz;
    QuizAttempt.create = async (docs, opts) => {
      createOpts = opts;
      return [{ _id: 'attempt-tx-1', ...docs[0] }];
    };
    User.findByIdAndUpdate = (id, update, opts) => {
      updateOpts = opts;
      return {
        select: async () => ({ _id: id, totalPoints: 110 }),
      };
    };

    try {
      const { statusCode, body } = await invokeHandler(submitQuiz, {
        user: { _id: 'user1' },
        body: {
          quizId: 'quiz1',
          answers: [{ questionId: 'q1', selectedAnswer: 'A' }],
        },
      });
      assert.equal(statusCode, 201);
      assert.equal(body.pointsEarned, 10);
      assert.equal(body.totalPoints, 110);
      assert.ok(createOpts?.session);
      assert.ok(updateOpts?.session);
      assert.deepEqual(tx.getCounts(), { transactionRuns: 1, ended: 1 });
    } finally {
      tx.restore();
      QuizAttempt.findOne = origFindOne;
      Quiz.findById = origFindQuiz;
      QuizAttempt.create = origCreate;
      User.findByIdAndUpdate = origUpdateUser;
    }
  });
});

describe('reviewSubmission and pending-reviews safeguards', () => {
  it('refuses to approve a submission whose task no longer exists and reverts status', async () => {
    const origFindOneAndUpdate = TaskSubmission.findOneAndUpdate;
    const origFindByIdAndUpdate = TaskSubmission.findByIdAndUpdate;
    const origUpdateUser = User.findByIdAndUpdate;
    const reverted = [];
    let xpAwarded = false;

    TaskSubmission.findOneAndUpdate = () => ({
      populate: async () => ({
        _id: 'sub-orphan',
        userId: 'user1',
        taskId: null,
        status: 'approved',
      }),
    });
    TaskSubmission.findByIdAndUpdate = async (id, patch) => {
      reverted.push({ id, patch });
    };
    User.findByIdAndUpdate = async () => {
      xpAwarded = true;
    };

    try {
      await assert.rejects(
        () =>
          invokeHandler(reviewSubmission, {
            params: { submissionId: 'sub-orphan' },
            body: { status: 'approved', reviewerNote: 'Looks good' },
          }),
        (err) => err.statusCode === 409 && /task no longer exists/i.test(err.message)
      );
      assert.equal(xpAwarded, false);
      assert.deepEqual(reverted, [{ id: 'sub-orphan', patch: { status: 'pending', reviewerNote: '' } }]);
    } finally {
      TaskSubmission.findOneAndUpdate = origFindOneAndUpdate;
      TaskSubmission.findByIdAndUpdate = origFindByIdAndUpdate;
      User.findByIdAndUpdate = origUpdateUser;
    }
  });

  it('allows rejecting an orphaned submission without awarding points', async () => {
    const origFindOneAndUpdate = TaskSubmission.findOneAndUpdate;
    const origUpdateUser = User.findByIdAndUpdate;
    let xpCalled = false;

    TaskSubmission.findOneAndUpdate = () => ({
      populate: async () => ({
        _id: 'sub-orphan',
        userId: 'user1',
        taskId: null,
        status: 'rejected',
        reviewerNote: 'Task removed',
      }),
    });
    User.findByIdAndUpdate = async () => {
      xpCalled = true;
    };

    try {
      const { statusCode, body } = await invokeHandler(reviewSubmission, {
        params: { submissionId: 'sub-orphan' },
        body: { status: 'rejected', reviewerNote: 'Task removed' },
      });
      assert.equal(statusCode, 200);
      assert.equal(body.submission.pointsAwarded, 0);
      assert.equal(xpCalled, false);
    } finally {
      TaskSubmission.findOneAndUpdate = origFindOneAndUpdate;
      User.findByIdAndUpdate = origUpdateUser;
    }
  });

  it('reverts submission to pending if awarding XP fails during approval', async () => {
    const origFindOneAndUpdate = TaskSubmission.findOneAndUpdate;
    const origFindByIdAndUpdate = TaskSubmission.findByIdAndUpdate;
    const origUpdateUser = User.findByIdAndUpdate;
    const reverted = [];

    TaskSubmission.findOneAndUpdate = () => ({
      populate: async () => ({
        _id: 'sub-1',
        userId: 'user1',
        taskId: { pointsReward: 50, title: 'Compost Bin' },
        status: 'approved',
      }),
    });
    TaskSubmission.findByIdAndUpdate = async (id, patch) => {
      reverted.push({ id, patch });
    };
    User.findByIdAndUpdate = async () => {
      throw new Error('User update failed');
    };

    try {
      await assert.rejects(
        () =>
          invokeHandler(reviewSubmission, {
            params: { submissionId: 'sub-1' },
            body: { status: 'approved', reviewerNote: 'Great!' },
          }),
        /User update failed/
      );
      assert.deepEqual(reverted, [{ id: 'sub-1', patch: { status: 'pending', reviewerNote: '' } }]);
    } finally {
      TaskSubmission.findOneAndUpdate = origFindOneAndUpdate;
      TaskSubmission.findByIdAndUpdate = origFindByIdAndUpdate;
      User.findByIdAndUpdate = origUpdateUser;
    }
  });

  it('returns 409 for already-reviewed submissions and prevents duplicate awards', async () => {
    const origFindOneAndUpdate = TaskSubmission.findOneAndUpdate;
    const origFindById = TaskSubmission.findById;
    const origUpdateUser = User.findByIdAndUpdate;
    let xpCalled = false;

    TaskSubmission.findOneAndUpdate = () => ({ populate: async () => null });
    TaskSubmission.findById = async () => ({ _id: 'sub-1', status: 'approved' });
    User.findByIdAndUpdate = async () => {
      xpCalled = true;
    };

    try {
      await assert.rejects(
        () =>
          invokeHandler(reviewSubmission, {
            params: { submissionId: 'sub-1' },
            body: { status: 'approved' },
          }),
        (err) => err.statusCode === 409 && /already been reviewed/i.test(err.message)
      );
      assert.equal(xpCalled, false);
    } finally {
      TaskSubmission.findOneAndUpdate = origFindOneAndUpdate;
      TaskSubmission.findById = origFindById;
      User.findByIdAndUpdate = origUpdateUser;
    }
  });

  it('validates pending-reviews status query values and rejects invalid ones with 400', async () => {
    const origFind = TaskSubmission.find;
    const capturedFilters = [];
    TaskSubmission.find = (filter) => {
      capturedFilters.push(filter);
      return makeLeanChain([]);
    };

    try {
      await invokeHandler(getPendingReviews, { query: {} });
      await invokeHandler(getPendingReviews, { query: { status: 'approved' } });
      await invokeHandler(getPendingReviews, { query: { status: 'rejected' } });
      assert.deepEqual(capturedFilters, [
        { status: 'pending' },
        { status: 'approved' },
        { status: 'rejected' },
      ]);

      await assert.rejects(
        () => invokeHandler(getPendingReviews, { query: { status: 'invalid' } }),
        (err) => err.statusCode === 400
      );
    } finally {
      TaskSubmission.find = origFind;
    }
  });

  it('falls back cleanly when MongoDB reports transactions are unsupported', async () => {
    const tx = stubTransactionSupport({ failUnsupported: true });
    const modes = [];

    try {
      const value = await runWithTransactionFallback(async ({ useTransaction }) => {
        modes.push(useTransaction);
        return 'ok';
      });
      assert.equal(value, 'ok');
      assert.deepEqual(modes, [false]);
      assert.deepEqual(tx.getCounts(), { transactionRuns: 1, ended: 1 });
    } finally {
      tx.restore();
    }
  });
});
