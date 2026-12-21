import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { useAuth } from '../context/AuthContext';
import { deleteLesson, getLessonById, getLessons } from '../api/lessonApi';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';

export default function LessonDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === 'teacher' || user?.role === 'ngo';

  const [lesson, setLesson] = useState(null);
  const [allLessons, setAllLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    Promise.all([
      getLessonById(id, { signal: controller.signal }),
      getLessons(undefined, { signal: controller.signal }),
    ])
      .then(([detailRes, listRes]) => {
        if (controller.signal.aborted) return;
        setLesson(detailRes?.lesson || null);
        setAllLessons(listRes?.lessons || []);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        setError(err?.message || 'Unable to load lesson details.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id]);

  const sanitizedHtml = useMemo(() => {
    if (!lesson?.content) return '';
    return DOMPurify.sanitize(lesson.content);
  }, [lesson?.content]);

  const { prevLesson, nextLesson } = useMemo(() => {
    const idx = allLessons.findIndex((item) => item._id === id);
    if (idx === -1) return { prevLesson: null, nextLesson: null };
    return {
      prevLesson: idx > 0 ? allLessons[idx - 1] : null,
      nextLesson: idx < allLessons.length - 1 ? allLessons[idx + 1] : null,
    };
  }, [allLessons, id]);

  const handleDelete = async () => {
    if (!lesson) return;
    if (!window.confirm(`Delete "${lesson.title}"?`)) return;
    try {
      await deleteLesson(lesson._id);
      navigate('/lessons');
    } catch (err) {
      setError(err?.message || 'Failed to delete lesson.');
    }
  };

  if (loading) {
    return <LoadingState message="Loading lesson..." />;
  }

  if (error && !lesson) {
    return (
      <div className="page-stack">
        <ErrorBanner title="Lesson unavailable" message={error} />
        <div>
          <Link to="/lessons" className="btn btn-secondary">
            ← Back to Lessons
          </Link>
        </div>
      </div>
    );
  }

  if (!lesson) return null;

  return (
    <div className="page-stack">
      <div className="filter-bar">
        <Link to="/lessons" className="btn btn-secondary btn-sm">
          ← Back to Lessons
        </Link>
        {isManager && (
          <div className="card-actions">
            <Link to="/quizzes" className="btn btn-secondary btn-sm">
              Manage Quizzes
            </Link>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
              Delete Lesson
            </button>
          </div>
        )}
      </div>

      {error && <ErrorBanner title="Action failed" message={error} />}

      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Class {lesson.classStandard} Curriculum
          </div>
          <h2 className="hero-title">
            <span aria-hidden="true" style={{ marginRight: '0.45rem' }}>
              {lesson.icon || '🌿'}
            </span>
            {lesson.title}
          </h2>
          <p className="hero-sub">{lesson.description}</p>
          <div className="hero-actions">
            {lesson.quiz ? (
              <Link to={`/quizzes/${lesson._id}`} className="hero-btn-solid">
                Take Lesson Quiz ({lesson.quiz.maxPoints} XP)
              </Link>
            ) : (
              isManager && (
                <Link to="/quizzes" className="hero-btn-solid">
                  Create Quiz for This Lesson
                </Link>
              )
            )}
            <Link to="/tasks" className="hero-btn-outline">
              Explore Related Tasks
            </Link>
          </div>
        </div>
        {lesson.quiz && (
          <div className="hero-stats-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(105px, 1fr))' }}>
            <div className="hero-stat-box">
              <div className="hero-stat-val">{lesson.quiz.questionCount}</div>
              <div className="hero-stat-label">Questions</div>
            </div>
            <div className="hero-stat-box">
              <div className="hero-stat-val">+{lesson.quiz.maxPoints}</div>
              <div className="hero-stat-label">Max XP</div>
            </div>
          </div>
        )}
      </section>

      <article
        className="lesson-article"
        // Sanitized via DOMPurify before rendering rich curriculum content.
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />

      {lesson.quiz && (
        <section className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <h3 className="section-title">{lesson.quiz.title}</h3>
              <StatusBadge value="student" label={`${lesson.quiz.questionCount} questions`} />
            </div>
            <p className="section-sub">
              Score points by completing this backend-graded quiz (up to {lesson.quiz.maxPoints} XP).
            </p>
          </div>
          <Link to={`/quizzes/${lesson._id}`} className="btn btn-primary">
            Start Quiz →
          </Link>
        </section>
      )}

      {(prevLesson || nextLesson) && (
        <nav className="lesson-nav-bar" aria-label="Lesson navigation">
          {prevLesson ? (
            <Link to={`/lessons/${prevLesson._id}`} className="btn btn-secondary">
              ← {prevLesson.title}
            </Link>
          ) : (
            <span />
          )}
          {nextLesson && (
            <Link to={`/lessons/${nextLesson._id}`} className="btn btn-secondary">
              {nextLesson.title} →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
