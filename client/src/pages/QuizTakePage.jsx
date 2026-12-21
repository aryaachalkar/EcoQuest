import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getMyQuizAttempts, getQuizByLessonId, submitQuiz } from '../api/quizApi';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function QuizTakePage() {
  const { lessonId } = useParams();
  const { refreshUser } = useAuth();

  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [existingAttempt, setExistingAttempt] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setResult(null);
    setAnswers({});

    Promise.all([
      getQuizByLessonId(lessonId, { signal: controller.signal }),
      getMyQuizAttempts({ signal: controller.signal }).catch(() => ({ attempts: [] })),
    ])
      .then(([quizRes, attemptRes]) => {
        if (controller.signal.aborted) return;
        const loadedQuiz = quizRes?.quiz || null;
        setQuiz(loadedQuiz);

        if (loadedQuiz) {
          const matched = (attemptRes?.attempts || []).find((att) => {
            const qid = typeof att.quizId === 'object' ? att.quizId?._id : att.quizId;
            return String(qid) === String(loadedQuiz._id);
          });
          setExistingAttempt(matched || null);
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        setError(err?.message || 'Unable to load quiz.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [lessonId]);

  const handleSelect = (questionId, option) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!quiz) return;
    setError('');

    const unanswered = quiz.questions.filter((q) => !answers[q._id]);
    if (unanswered.length > 0) {
      setError(`Please answer all ${quiz.totalQuestions} questions before submitting (${unanswered.length} remaining).`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        quizId: quiz._id,
        answers: quiz.questions.map((q) => ({
          questionId: q._id,
          selectedAnswer: answers[q._id],
        })),
      };
      const res = await submitQuiz(payload);
      setResult(res);
      await refreshUser();
    } catch (err) {
      if (err?.status === 409 && err?.data) {
        setExistingAttempt({
          score: err.data.previousScore,
          pointsEarned: err.data.pointsEarned,
        });
      }
      setError(err?.message || 'Could not submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading quiz questions..." />;
  }

  if (!quiz) {
    return (
      <div className="page-stack">
        <ErrorBanner title="Quiz unavailable" message={error || 'No quiz found for this lesson.'} />
        <div>
          <Link to="/quizzes" className="btn btn-secondary">
            ← Back to Quizzes
          </Link>
        </div>
      </div>
    );
  }

  const answeredCount = quiz.questions.filter((q) => Boolean(answers[q._id])).length;
  const progressPct = quiz.totalQuestions
    ? Math.round((answeredCount / quiz.totalQuestions) * 100)
    : 0;

  return (
    <div className="page-stack">
      <div className="filter-bar">
        <Link to="/quizzes" className="btn btn-secondary btn-sm">
          ← Back to Quizzes
        </Link>
        <Link to={`/lessons/${lessonId}`} className="btn btn-secondary btn-sm">
          Review Lesson
        </Link>
      </div>

      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Backend-Graded Quiz
          </div>
          <h2 className="hero-title">{quiz.title}</h2>
          <p className="hero-sub">
            Earn {quiz.pointsPerQuestion} XP per correct answer. Your submission is graded securely on the server.
          </p>
        </div>
        <div className="hero-stats-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(105px, 1fr))' }}>
          <div className="hero-stat-box">
            <div className="hero-stat-val">{quiz.totalQuestions}</div>
            <div className="hero-stat-label">Questions</div>
          </div>
          <div className="hero-stat-box">
            <div className="hero-stat-val">
              +{quiz.totalQuestions * quiz.pointsPerQuestion}
            </div>
            <div className="hero-stat-label">Max XP</div>
          </div>
        </div>
      </section>

      {error && <ErrorBanner title="Quiz submission" message={error} />}

      {/* Already attempted view */}
      {existingAttempt && !result && (
        <section className="card page-stack" style={{ gap: '0.9rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h3 className="section-title">You already completed this quiz</h3>
            <StatusBadge value="approved" label={`Score: ${existingAttempt.score}%`} />
          </div>
          <p className="section-sub">
            Each student may submit one graded attempt per quiz. You earned{' '}
            <strong>+{existingAttempt.pointsEarned} XP</strong> on your previous attempt.
          </p>
          <div className="card-actions">
            <Link to="/quizzes" className="btn btn-primary btn-sm">
              Browse Other Quizzes
            </Link>
            <Link to="/dashboard" className="btn btn-secondary btn-sm">
              Back to Dashboard
            </Link>
          </div>
        </section>
      )}

      {/* Graded result view */}
      {result && (
        <section className="card page-stack" style={{ gap: '1.15rem' }}>
          <div className="section-header">
            <div>
              <h3 className="section-title">{result.message || 'Quiz Completed!'}</h3>
              <p className="section-sub">
                You answered {result.correctAnswers} of {result.totalQuestions} correctly and earned{' '}
                <strong>+{result.pointsEarned} XP</strong>
                {result.totalPoints !== undefined ? ` (Total: ${result.totalPoints} XP)` : ''}.
              </p>
            </div>
            <StatusBadge
              value={result.score >= 70 ? 'approved' : 'pending'}
              label={`${result.score}%`}
            />
          </div>

          <div className="page-stack" style={{ gap: '0.75rem' }}>
            {(result.results || []).map((item, idx) => (
              <div
                key={item.questionId || idx}
                className={`result-item ${item.isCorrect ? 'correct' : 'wrong'}`}
              >
                <strong>
                  {idx + 1}. {item.questionText}
                </strong>
                <div style={{ fontSize: '0.86rem' }}>
                  Your answer: <strong>{item.studentAnswer || '—'}</strong>{' '}
                  {item.isCorrect ? '✅' : '❌'}
                </div>
                {!item.isCorrect && (
                  <div style={{ fontSize: '0.86rem', color: 'var(--g-mid)' }}>
                    Correct answer: <strong>{item.correctAnswer}</strong>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="card-actions">
            <Link to="/quizzes" className="btn btn-primary">
              View Quiz Hub
            </Link>
            <Link to="/leaderboard" className="btn btn-secondary">
              Check Leaderboard
            </Link>
          </div>
        </section>
      )}

      {/* Active quiz form */}
      {!existingAttempt && !result && (
        <form onSubmit={handleSubmit} className="page-stack">
          <div className="card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.84rem',
                marginBottom: 8,
                fontWeight: 600,
              }}
            >
              <span>Progress</span>
              <span>
                {answeredCount} / {quiz.totalQuestions} answered ({progressPct}%)
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          {quiz.questions.map((question, qIndex) => (
            <fieldset
              key={question._id}
              className="quiz-question-card"
              style={{ border: '1px solid var(--g-border)' }}
            >
              <legend className="sr-only">Question {qIndex + 1}</legend>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--g-mid)', textTransform: 'uppercase' }}>
                Question {qIndex + 1} of {quiz.totalQuestions}
              </div>
              <h3 className="eco-card-title">{question.questionText}</h3>
              <div className="page-stack" style={{ gap: '0.55rem' }}>
                {question.options.map((opt, optIdx) => {
                  const selected = answers[question._id] === opt;
                  return (
                    <button
                      key={`${question._id}-${optIdx}`}
                      type="button"
                      className={`quiz-option${selected ? ' selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => handleSelect(question._id, opt)}
                    >
                      <span className="quiz-option-letter" aria-hidden="true">
                        {LETTERS[optIdx] || optIdx + 1}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Grading Answers...' : 'Submit Quiz for Grading'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
