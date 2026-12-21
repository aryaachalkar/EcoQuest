const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const TaskSubmission = require('../models/TaskSubmission');
const QuizAttempt = require('../models/QuizAttempt');
const { getLeaderboard } = require('../controllers/userController');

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

describe('GET /api/users/leaderboard backward compatibility', () => {
  it('returns both schoolName and legacy school fields for each entry', async () => {
    const originalFind = User.find;
    const originalTaskAgg = TaskSubmission.aggregate;
    const originalQuizAgg = QuizAttempt.aggregate;

    const fakeLeaders = [
      {
        _id: '507f1f77bcf86cd799439011',
        firstName: 'Aarav',
        lastName: 'Patil',
        schoolName: 'Pune Municipal High School',
        classStandard: 7,
        totalPoints: 250,
      },
      {
        _id: '507f1f77bcf86cd799439012',
        firstName: 'Meera',
        lastName: 'Joshi',
        schoolName: 'Green Valley School',
        classStandard: 8,
        totalPoints: 180,
      },
    ];

    User.find = () => ({
      select: () => ({
        sort: () => ({
          limit: () => ({
            lean: async () => fakeLeaders,
          }),
        }),
      }),
    });
    TaskSubmission.aggregate = async () => [{ _id: '507f1f77bcf86cd799439011', count: 3 }];
    QuizAttempt.aggregate = async () => [{ _id: '507f1f77bcf86cd799439012', count: 2 }];

    try {
      const { statusCode, body } = await invokeHandler(getLeaderboard, { query: {} });
      assert.equal(statusCode, 200);
      assert.equal(body.success, true);
      assert.equal(body.count, 2);

      assert.equal(body.leaderboard[0].schoolName, 'Pune Municipal High School');
      assert.equal(body.leaderboard[0].school, 'Pune Municipal High School');
      assert.equal(body.leaderboard[0].tasksCompleted, 3);
      assert.equal(body.leaderboard[0].quizzesCompleted, 0);

      assert.equal(body.leaderboard[1].schoolName, 'Green Valley School');
      assert.equal(body.leaderboard[1].school, 'Green Valley School');
      assert.equal(body.leaderboard[1].tasksCompleted, 0);
      assert.equal(body.leaderboard[1].quizzesCompleted, 2);
    } finally {
      User.find = originalFind;
      TaskSubmission.aggregate = originalTaskAgg;
      QuizAttempt.aggregate = originalQuizAgg;
    }
  });
});
