import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getLessons } from '../api/lessonApi';
import {
  createQuiz,
  deleteQuiz,
  getMyQuizAttempts,
  getQuizForManagement,
  updateQuiz,
} from '../api/quizApi';
import { formatDate } from '../utils/format';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

const emptyQuestion = () => ({
  questionText: '',
  options: ['', '', '', ''],
  correctAnswer: '',
});

export default function QuizzesPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'teacher' || user?.role === 'ngo';

  const [lessons, setLessons] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Teacher/NGO quiz editor modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [quizForm, setQuizForm] = useState({
    lessonId: '',
    title: '',
    pointsPerQuestion: '10',
    questions: [emptyQuestion()],
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = async (signal) => {
    setLoading(true);
    setError('');
    try {
      const [lessonRes, attemptRes] = await Promise.all([
        getLessons(undefined, { signal }),
        isManager ? Promise.resolve({ attempts: [] }) : getMyQuizAttempts({ signal }),
      ]);
      if (signal?.aborted) return;
      setLessons(lessonRes?.lessons || []);
      setAttempts(attemptRes?.attempts || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load quizzes.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isManager]);

  const quizLessons = useMemo(() => lessons.filter((l) => l.quiz), [lessons]);
  const lessonsWithoutQuiz = useMemo(() => lessons.filter((l) => !l.quiz), [lessons]);

  const attemptByQuizId = useMemo(() => {
    const map = new Map();
    for (const att of attempts) {
      const qid = typeof att.quizId === 'object' ? att.quizId?._id : att.quizId;
      if (qid) map.set(String(qid), att);
    }
    return map;
  }, [attempts]);

  const avgScore = useMemo(() => {
    if (attempts.length === 0) return 0;
    return Math.round(attempts.reduce((sum, a) => sum + (a.score || 0), 0) / attempts.length);
  }, [attempts]);

  const quizXp = useMemo(
    () => attempts.reduce((sum, a) => sum + (a.pointsEarned || 0), 0),
    [attempts]
  );

  const openCreateQuiz = (lessonId = '') => {
    setEditingQuizId(null);
    setQuizForm({
      lessonId: lessonId || lessonsWithoutQuiz[0]?._id || '',
      title: '',
      pointsPerQuestion: '10',
      questions: [emptyQuestion()],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditQuiz = async (lesson) => {
    setFormError('');
    try {
      const res = await getQuizForManagement(lesson._id);
      const q = res?.quiz;
      if (!q) return;
      setEditingQuizId(q._id);
      setQuizForm({
        lessonId: String(q.lessonId),
        title: q.title,
        pointsPerQuestion: String(q.pointsPerQuestion || 10),
        questions: q.questions.map((item) => ({
          questionText: item.questionText,
          options: [...item.options],
          correctAnswer: item.correctAnswer,
        })),
      });
      setModalOpen(true);
    } catch (err) {
      setError(err?.message || 'Unable to load quiz for editing.');
    }
  };

  const updateQuestionField = (idx, patch) => {
    setQuizForm((prev) => {
      const next = prev.questions.map((q, i) => (i === idx ? { ...q, ...patch } : q));
      return { ...prev, questions: next };
    });
  };

  const updateOption = (qIdx, oIdx, value) => {
    setQuizForm((prev) => {
      const next = prev.questions.map((q, i) => {
        if (i !== qIdx) return q;
        const opts = q.options.map((opt, j) => (j === oIdx ? value : opt));
        const correct = q.options[oIdx] === q.correctAnswer ? value : q.correctAnswer;
        return { ...q, options: opts, correctAnswer: correct };
      });
      return { ...prev, questions: next };
    });
  };

  const handleSaveQuiz = async (event) => {
    event.preventDefault();
    setFormError('');
    setFeedback('');

    const cleanedQuestions = quizForm.questions.map((q) => ({
      questionText: q.questionText.trim(),
      options: q.options.map((o) => o.trim()).filter(Boolean),
      correctAnswer: q.correctAnswer.trim(),
    }));

    if (!quizForm.title.trim()) {
      setFormError('Quiz title is required.');
      return;
    }
    if (!editingQuizId && !quizForm.lessonId) {
      setFormError('Please select a lesson for this quiz.');
      return;
    }
    for (let i = 0; i < cleanedQuestions.length; i += 1) {
      const q = cleanedQuestions[i];
      if (!q.questionText) {
        setFormError(`Question ${i + 1}: enter question text.`);
        return;
      }
      if (q.options.length < 2) {
        setFormError(`Question ${i + 1}: provide at least 2 options.`);
        return;
      }
      if (!q.correctAnswer || !q.options.includes(q.correctAnswer)) {
        setFormError(`Question ${i + 1}: choose a correct answer matching one of the options.`);
        return;
      }
    }

    setSaving(true);
    try {
      if (editingQuizId) {
        await updateQuiz(editingQuizId, {
          title: quizForm.title.trim(),
          pointsPerQuestion: Number(quizForm.pointsPerQuestion),
          questions: cleanedQuestions,
        });
        setFeedback(`Updated quiz "${quizForm.title.trim()}".`);
      } else {
        await createQuiz({
          lessonId: quizForm.lessonId,
          title: quizForm.title.trim(),
          pointsPerQuestion: Number(quizForm.pointsPerQuestion),
          questions: cleanedQuestions,
        });
        setFeedback(`Created quiz "${quizForm.title.trim()}".`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err?.message || 'Unable to save quiz.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuiz = async (lesson) => {
    if (!lesson.quiz) return;
    if (!window.confirm(`Delete quiz "${lesson.quiz.title}"? Blocked if students have attempted it.`)) {
      return;
    }
    setError('');
    setFeedback('');
    try {
      await deleteQuiz(lesson.quiz.id);
      setFeedback(`Deleted quiz "${lesson.quiz.title}".`);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Could not delete quiz.');
    }
  };

  return (
    <div className="page-stack">
      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Quiz Hub
          </div>
          <h2 className="hero-title">
            Challenge your <em>Eco Knowledge!</em>
          </h2>
          <p className="hero-sub">
            Every quiz is graded on the EcoQuest backend. Correct answers are never sent to the browser before submission, keeping scores and XP fair.
          </p>
          {isManager && lessonsWithoutQuiz.length > 0 && (
            <div className="hero-actions">
              <button type="button" className="hero-btn-solid" onClick={() => openCreateQuiz()}>
                + New Quiz
              </button>
            </div>
          )}
        </div>
        <div className="hero-stats-grid">
          {isManager ? (
            <>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{quizLessons.length}</div>
                <div className="hero-stat-label">Active Quizzes</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{lessonsWithoutQuiz.length}</div>
                <div className="hero-stat-label">Need Quiz</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">
                  +{quizLessons.reduce((sum, l) => sum + (l.quiz?.maxPoints || 0), 0)}
                </div>
                <div className="hero-stat-label">Total XP</div>
              </div>
            </>
          ) : (
            <>
              <div className="hero-stat-box">
                <div className="hero-stat-val">
                  {attempts.length}/{quizLessons.length}
                </div>
                <div className="hero-stat-label">Quizzes Done</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{avgScore}%</div>
                <div className="hero-stat-label">Avg. Score</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">+{quizXp}</div>
                <div className="hero-stat-label">XP Earned</div>
              </div>
            </>
          )}
        </div>
      </section>

      {feedback && (
        <div className="alert alert-success" role="status">
          <span>{feedback}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFeedback('')}>
            Dismiss
          </button>
        </div>
      )}

      {error && <ErrorBanner title="Quiz error" message={error} onRetry={() => loadData()} />}

      {loading ? (
        <LoadingState message="Loading quizzes..." />
      ) : quizLessons.length === 0 ? (
        <EmptyState
          icon="🧠"
          title="No quizzes available yet"
          description="Quizzes will appear here once linked to lessons."
        />
      ) : (
        <div className="card-grid-3">
          {quizLessons.map((lesson) => {
            const attempt = attemptByQuizId.get(String(lesson.quiz.id));
            return (
              <article key={lesson._id} className={`eco-card${attempt ? ' completed' : ''}`}>
                <div className="eco-card-top">
                  <div className="eco-card-icon" aria-hidden="true">
                    {lesson.icon || '🧠'}
                  </div>
                  <div className="eco-card-badges">
                    <StatusBadge value="student" label={`Class ${lesson.classStandard}`} />
                    {attempt && (
                      <StatusBadge value="approved" label={`Completed · ${attempt.score}%`} />
                    )}
                  </div>
                </div>

                <h3 className="eco-card-title">{lesson.quiz.title}</h3>
                <p className="eco-card-desc">
                  Linked to <strong>{lesson.title}</strong> · {lesson.quiz.questionCount} questions
                </p>

                <div className="eco-card-footer">
                  <span className="eco-pts">
                    {attempt
                      ? `Earned +${attempt.pointsEarned} XP`
                      : `Up to +${lesson.quiz.maxPoints} XP`}
                  </span>
                  <div className="card-actions">
                    <Link
                      to={`/quizzes/${lesson._id}`}
                      className={`btn btn-sm ${attempt ? 'btn-secondary' : 'btn-primary'}`}
                    >
                      {attempt ? 'View Status' : isManager ? 'Preview' : 'Start Quiz'}
                    </Link>
                    {isManager && (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditQuiz(lesson)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteQuiz(lesson)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isManager && lessonsWithoutQuiz.length > 0 && (
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Lessons Without a Quiz</h3>
              <p className="section-sub">Attach a graded quiz to any lesson</p>
            </div>
          </div>
          <div className="dash-list">
            {lessonsWithoutQuiz.map((lesson) => (
              <div key={lesson._id} className="dash-item">
                <div className="dash-item-left">
                  <div className="dash-emoji" aria-hidden="true">
                    {lesson.icon || '🌿'}
                  </div>
                  <div>
                    <div className="dash-item-title">{lesson.title}</div>
                    <div className="dash-item-meta">Class {lesson.classStandard}</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openCreateQuiz(lesson._id)}
                >
                  + Add Quiz
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {!isManager && (
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">My Quiz Attempt History</h3>
              <p className="section-sub">Recorded directly from MongoDB</p>
            </div>
          </div>
          {attempts.length === 0 ? (
            <EmptyState
              icon="📝"
              title="No attempts yet"
              description="Complete your first quiz above to see your scores and XP history here."
            />
          ) : (
            <div className="table-wrap">
              <table className="eco-table">
                <thead>
                  <tr>
                    <th>Quiz</th>
                    <th>Lesson</th>
                    <th>Score</th>
                    <th>Correct</th>
                    <th>XP Earned</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts.map((att) => (
                    <tr key={att._id}>
                      <td><strong>{att.quizId?.title || 'Quiz'}</strong></td>
                      <td>
                        {att.quizId?.lessonId
                          ? `${att.quizId.lessonId.icon || '🌿'} ${att.quizId.lessonId.title}`
                          : '—'}
                      </td>
                      <td>
                        <StatusBadge
                          value={att.score >= 70 ? 'approved' : 'pending'}
                          label={`${att.score}%`}
                        />
                      </td>
                      <td>
                        {att.correctAnswers}/{att.totalQuestions}
                      </td>
                      <td className="eco-pts">+{att.pointsEarned} XP</td>
                      <td>{formatDate(att.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Modal
        isOpen={modalOpen}
        title={editingQuizId ? 'Edit Quiz' : 'Create Quiz'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveQuiz} className="page-stack" style={{ gap: '0.9rem' }}>
          {formError && <ErrorBanner title="Cannot save quiz" message={formError} />}
          <div className="form-grid">
            {!editingQuizId && (
              <div className="form-field full">
                <label htmlFor="quiz-lesson" className="form-label">
                  Linked Lesson
                </label>
                <select
                  id="quiz-lesson"
                  className="form-select"
                  value={quizForm.lessonId}
                  onChange={(e) => setQuizForm({ ...quizForm, lessonId: e.target.value })}
                  required
                >
                  <option value="">Select a lesson...</option>
                  {lessonsWithoutQuiz.map((l) => (
                    <option key={l._id} value={l._id}>
                      Class {l.classStandard} — {l.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="quiz-title" className="form-label">
                Quiz Title
              </label>
              <input
                id="quiz-title"
                className="form-input"
                maxLength={120}
                value={quizForm.title}
                onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="quiz-ppq" className="form-label">
                Points per Question (1–100)
              </label>
              <input
                id="quiz-ppq"
                type="number"
                min={1}
                max={100}
                className="form-input"
                value={quizForm.pointsPerQuestion}
                onChange={(e) => setQuizForm({ ...quizForm, pointsPerQuestion: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="page-stack" style={{ gap: '0.75rem' }}>
            {quizForm.questions.map((q, qIdx) => (
              <div key={qIdx} className="question-builder-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.88rem' }}>Question {qIdx + 1}</strong>
                  {quizForm.questions.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() =>
                        setQuizForm((prev) => ({
                          ...prev,
                          questions: prev.questions.filter((_, i) => i !== qIdx),
                        }))
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  className="form-input"
                  placeholder="Enter question text"
                  value={q.questionText}
                  onChange={(e) => updateQuestionField(qIdx, { questionText: e.target.value })}
                  required
                />
                <div className="form-grid">
                  {q.options.map((opt, oIdx) => (
                    <input
                      key={oIdx}
                      className="form-input"
                      placeholder={`Option ${oIdx + 1}`}
                      value={opt}
                      onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                    />
                  ))}
                </div>
                <div className="form-field">
                  <label className="form-label">Correct Answer</label>
                  <select
                    className="form-select"
                    value={q.correctAnswer}
                    onChange={(e) => updateQuestionField(qIdx, { correctAnswer: e.target.value })}
                    required
                  >
                    <option value="">Select correct option...</option>
                    {q.options
                      .map((o) => o.trim())
                      .filter(Boolean)
                      .map((opt, i) => (
                        <option key={i} value={opt}>
                          {opt}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              setQuizForm((prev) => ({
                ...prev,
                questions: [...prev.questions, emptyQuestion()],
              }))
            }
          >
            + Add Question
          </button>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingQuizId ? 'Save Changes' : 'Create Quiz'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
