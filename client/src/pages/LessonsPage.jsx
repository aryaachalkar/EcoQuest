import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { createLesson, deleteLesson, getLessons, updateLesson } from '../api/lessonApi';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

const EMPTY_FORM = {
  title: '',
  description: '',
  content: '',
  classStandard: '7',
  icon: '🌿',
};

export default function LessonsPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'teacher' || user?.role === 'ngo';

  const [lessons, setLessons] = useState([]);
  const [classFilter, setClassFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Modal state for teacher/NGO CRUD
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadLessons = async (selectedClass = classFilter, signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await getLessons(selectedClass || undefined, { signal });
      if (signal?.aborted) return;
      setLessons(res?.lessons || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load lessons.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadLessons(classFilter, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classFilter]);

  const filteredLessons = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return lessons;
    return lessons.filter(
      (l) =>
        l.title.toLowerCase().includes(term) ||
        l.description.toLowerCase().includes(term)
    );
  }, [lessons, search]);

  const openCreateModal = () => {
    setEditingLesson(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (lesson) => {
    setEditingLesson(lesson);
    setForm({
      title: lesson.title || '',
      description: lesson.description || '',
      content: lesson.content || '',
      classStandard: String(lesson.classStandard || 7),
      icon: lesson.icon || '🌿',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError('');
    setFeedback('');

    if (!form.title.trim() || !form.description.trim() || !form.content.trim()) {
      setFormError('Title, description, and lesson content are all required.');
      return;
    }

    setSaving(true);
    try {
      if (editingLesson) {
        await updateLesson(editingLesson._id, form);
        setFeedback(`Updated "${form.title.trim()}" successfully.`);
      } else {
        await createLesson(form);
        setFeedback(`Created "${form.title.trim()}" successfully.`);
      }
      setModalOpen(false);
      await loadLessons(classFilter);
    } catch (err) {
      setFormError(err?.message || 'Unable to save lesson.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lesson) => {
    setError('');
    setFeedback('');
    const confirmed = window.confirm(
      `Delete "${lesson.title}"? This is blocked if students have attempted its quiz.`
    );
    if (!confirmed) return;

    try {
      await deleteLesson(lesson._id);
      setFeedback(`Deleted "${lesson.title}".`);
      await loadLessons(classFilter);
    } catch (err) {
      setError(err?.message || 'Could not delete lesson.');
    }
  };

  return (
    <div className="page-stack">
      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Curriculum Hub
          </div>
          <h2 className="hero-title">
            Learn through <em>Nature&apos;s Lens</em>
          </h2>
          <p className="hero-sub">
            Explore interactive environmental science lessons aligned with Indian school classes, then launch each lesson&apos;s graded quiz to earn EcoPoints.
          </p>
          {isManager && (
            <div className="hero-actions">
              <button type="button" className="hero-btn-solid" onClick={openCreateModal}>
                + New Lesson
              </button>
            </div>
          )}
        </div>
        <div className="hero-stats-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(105px, 1fr))' }}>
          <div className="hero-stat-box">
            <div className="hero-stat-val">{lessons.length}</div>
            <div className="hero-stat-label">Lessons</div>
          </div>
          <div className="hero-stat-box">
            <div className="hero-stat-val">{lessons.filter((l) => l.quiz).length}</div>
            <div className="hero-stat-label">With Quiz</div>
          </div>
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

      {error && (
        <ErrorBanner title="Lesson error" message={error} onRetry={() => loadLessons(classFilter)} />
      )}

      <div className="card">
        <div className="filter-bar">
          <div className="chip-group" role="group" aria-label="Filter lessons by class">
            <button
              type="button"
              className={`filter-chip${classFilter === '' ? ' active' : ''}`}
              onClick={() => setClassFilter('')}
            >
              All Classes
            </button>
            {[6, 7, 8, 9, 10].map((cls) => (
              <button
                key={cls}
                type="button"
                className={`filter-chip${classFilter === String(cls) ? ' active' : ''}`}
                onClick={() => setClassFilter(String(cls))}
              >
                Class {cls}
              </button>
            ))}
          </div>

          <input
            type="search"
            className="form-input search-input"
            placeholder="Search lessons..."
            aria-label="Search lessons"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading lessons from EcoQuest..." />
      ) : filteredLessons.length === 0 ? (
        <EmptyState
          icon="📚"
          title="No matching lessons"
          description={
            search || classFilter
              ? 'Try clearing your class filter or search query.'
              : 'No lessons have been published yet.'
          }
          action={
            (search || classFilter) && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearch('');
                  setClassFilter('');
                }}
              >
                Clear Filters
              </button>
            )
          }
        />
      ) : (
        <div className="card-grid-3">
          {filteredLessons.map((lesson) => (
            <article key={lesson._id} className="eco-card">
              <div className="eco-card-top">
                <div className="eco-card-icon" aria-hidden="true">
                  {lesson.icon || '🌿'}
                </div>
                <div className="eco-card-badges">
                  <StatusBadge value="student" label={`Class ${lesson.classStandard}`} />
                  {lesson.quiz && (
                    <StatusBadge
                      value="teacher"
                      label={`${lesson.quiz.questionCount} Qs · ${lesson.quiz.maxPoints} XP`}
                    />
                  )}
                </div>
              </div>

              <h3 className="eco-card-title">{lesson.title}</h3>
              <p className="eco-card-desc">{lesson.description}</p>

              <div className="eco-card-footer">
                <Link to={`/lessons/${lesson._id}`} className="btn btn-primary btn-sm">
                  Open Lesson
                </Link>
                <div className="card-actions">
                  {lesson.quiz && (
                    <Link to={`/quizzes/${lesson._id}`} className="btn btn-secondary btn-sm">
                      Quiz
                    </Link>
                  )}
                  {isManager && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEditModal(lesson)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(lesson)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editingLesson ? 'Edit Lesson' : 'Create New Lesson'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="page-stack" style={{ gap: '0.9rem' }}>
          {formError && <ErrorBanner title="Cannot save lesson" message={formError} />}
          <div className="form-grid">
            <div className="form-field full">
              <label htmlFor="lesson-title" className="form-label">
                Lesson Title
              </label>
              <input
                id="lesson-title"
                className="form-input"
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="lesson-class" className="form-label">
                Class Standard (1–10)
              </label>
              <select
                id="lesson-class"
                className="form-select"
                value={form.classStandard}
                onChange={(e) => setForm({ ...form, classStandard: e.target.value })}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="lesson-icon" className="form-label">
                Emoji Icon
              </label>
              <input
                id="lesson-icon"
                className="form-input"
                maxLength={16}
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
              />
            </div>

            <div className="form-field full">
              <label htmlFor="lesson-desc" className="form-label">
                Short Description
              </label>
              <textarea
                id="lesson-desc"
                className="form-textarea"
                rows={2}
                maxLength={500}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>

            <div className="form-field full">
              <label htmlFor="lesson-content" className="form-label">
                Lesson Content (HTML supported, sanitized on display)
              </label>
              <textarea
                id="lesson-content"
                className="form-textarea"
                rows={7}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="<h2>Introduction</h2><p>Write lesson content here...</p>"
                required
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingLesson ? 'Save Changes' : 'Create Lesson'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
