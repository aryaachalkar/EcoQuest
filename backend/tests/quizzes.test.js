const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Lesson = require('../models/Lesson');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const {
  createQuiz,
  updateQuiz,
  deleteQuiz,
  getQuizForManagement,
} = require('../controllers/quizController');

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

describe('Quiz management CRUD safeguards (teacher / ngo)', () => {
  it('createQuiz rejects invalid correctAnswer not in options', async () => {
    const origLessonFind = Lesson.findById;
    const origQuizFindOne = Quiz.findOne;
    Lesson.findById = () => ({ select: () => ({ lean: async () => ({ _id: 'l1' }) }) });
    Quiz.findOne = () => ({ select: () => ({ lean: async () => null }) });

    try {
      await assert.rejects(
        () =>
          invokeHandler(createQuiz, {
            body: {
              lessonId: 'l1',
              title: 'Forest Quiz',
              questions: [
                {
                  questionText: 'What do trees release?',
                  options: ['Oxygen', 'Plastic'],
                  correctAnswer: 'Nitrogen',
                },
              ],
            },
          }),
        (err) => err.statusCode === 400 && /correctAnswer/.test(err.message)
      );
    } finally {
      Lesson.findById = origLessonFind;
      Quiz.findOne = origQuizFindOne;
    }
  });

  it('createQuiz rejects duplicate quiz for the same lesson with 409', async () => {
    const origLessonFind = Lesson.findById;
    const origQuizFindOne = Quiz.findOne;
    Lesson.findById = () => ({ select: () => ({ lean: async () => ({ _id: 'l1' }) }) });
    Quiz.findOne = () => ({ select: () => ({ lean: async () => ({ _id: 'q1' }) }) });

    try {
      await assert.rejects(
        () =>
          invokeHandler(createQuiz, {
            body: {
              lessonId: 'l1',
              title: 'Duplicate Quiz',
              questions: [
                { questionText: 'Q1', options: ['A', 'B'], correctAnswer: 'A' },
              ],
            },
          }),
        (err) => err.statusCode === 409
      );
    } finally {
      Lesson.findById = origLessonFind;
      Quiz.findOne = origQuizFindOne;
    }
  });

  it('createQuiz creates normalized quiz when lesson exists and no duplicate quiz exists', async () => {
    const origLessonFind = Lesson.findById;
    const origQuizFindOne = Quiz.findOne;
    const origQuizCreate = Quiz.create;
    Lesson.findById = () => ({ select: () => ({ lean: async () => ({ _id: 'l1' }) }) });
    Quiz.findOne = () => ({ select: () => ({ lean: async () => null }) });
    Quiz.create = async (doc) => ({ _id: 'q_new', ...doc });

    try {
      const { statusCode, body } = await invokeHandler(createQuiz, {
        body: {
          lessonId: 'l1',
          title: '  Water Quiz  ',
          pointsPerQuestion: 15,
          questions: [
            { questionText: '  H2O is? ', options: [' Water ', ' Sand '], correctAnswer: 'Water' },
          ],
        },
      });
      assert.equal(statusCode, 201);
      assert.equal(body.success, true);
      assert.equal(body.quiz.title, 'Water Quiz');
      assert.equal(body.quiz.pointsPerQuestion, 15);
      assert.equal(body.quiz.questions[0].questionText, 'H2O is?');
      assert.deepEqual(body.quiz.questions[0].options, ['Water', 'Sand']);
    } finally {
      Lesson.findById = origLessonFind;
      Quiz.findOne = origQuizFindOne;
      Quiz.create = origQuizCreate;
    }
  });

  it('updateQuiz returns 409 when replacing questions on an attempted quiz', async () => {
    const origFindById = Quiz.findById;
    const origCount = QuizAttempt.countDocuments;
    Quiz.findById = async () => ({ _id: 'q1' });
    QuizAttempt.countDocuments = async () => 2;

    try {
      await assert.rejects(
        () =>
          invokeHandler(updateQuiz, {
            params: { id: 'q1' },
            body: {
              questions: [{ questionText: 'New Q', options: ['A', 'B'], correctAnswer: 'A' }],
            },
          }),
        (err) => err.statusCode === 409
      );
    } finally {
      Quiz.findById = origFindById;
      QuizAttempt.countDocuments = origCount;
    }
  });

  it('deleteQuiz returns 409 when student attempts exist and deletes when empty', async () => {
    const origFindById = Quiz.findById;
    const origCount = QuizAttempt.countDocuments;
    const origDelete = Quiz.findByIdAndDelete;
    let deletedId = null;

    Quiz.findById = () => ({ select: () => ({ lean: async () => ({ _id: 'q1' }) }) });
    QuizAttempt.countDocuments = async () => 1;
    Quiz.findByIdAndDelete = async (id) => {
      deletedId = id;
    };

    try {
      await assert.rejects(
        () => invokeHandler(deleteQuiz, { params: { id: 'q1' } }),
        (err) => err.statusCode === 409
      );
      assert.equal(deletedId, null);

      QuizAttempt.countDocuments = async () => 0;
      const { statusCode, body } = await invokeHandler(deleteQuiz, { params: { id: 'q1' } });
      assert.equal(statusCode, 200);
      assert.equal(body.success, true);
      assert.equal(deletedId, 'q1');
    } finally {
      Quiz.findById = origFindById;
      QuizAttempt.countDocuments = origCount;
      Quiz.findByIdAndDelete = origDelete;
    }
  });

  it('getQuizForManagement includes correctAnswer for teacher/ngo editing', async () => {
    const origFindOne = Quiz.findOne;
    Quiz.findOne = () => ({
      lean: async () => ({
        _id: 'q1',
        lessonId: 'l1',
        title: 'Forest Quiz',
        questions: [{ questionText: 'Q', options: ['A', 'B'], correctAnswer: 'A' }],
      }),
    });

    try {
      const { statusCode, body } = await invokeHandler(getQuizForManagement, {
        params: { lessonId: 'l1' },
      });
      assert.equal(statusCode, 200);
      assert.equal(body.quiz.questions[0].correctAnswer, 'A');
    } finally {
      Quiz.findOne = origFindOne;
    }
  });
});
