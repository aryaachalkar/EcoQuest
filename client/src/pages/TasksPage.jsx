import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  createTask,
  deleteTask,
  getMySubmissions,
  getTasks,
  updateTask,
} from '../api/taskApi';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

const EMPTY_FORM = {
  title: '',
  description: '',
  pointsReward: '50',
  difficulty: 'medium',
  icon: '🌱',
};

export default function TasksPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'teacher' || user?.role === 'ngo';

  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Teacher/NGO modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = async (diff = difficultyFilter, signal) => {
    setLoading(true);
    setError('');
    try {
      const [taskRes, subRes] = await Promise.all([
        getTasks(diff || undefined, { signal }),
        isManager ? Promise.resolve({ submissions: [] }) : getMySubmissions({ signal }),
      ]);
      if (signal?.aborted) return;
      setTasks(taskRes?.tasks || []);
      setSubmissions(subRes?.submissions || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load tasks.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(difficultyFilter, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficultyFilter, isManager]);

  const submissionByTaskId = useMemo(() => {
    const map = new Map();
    const priority = { approved: 3, pending: 2, rejected: 1 };
    for (const sub of submissions) {
      const tid = typeof sub.taskId === 'object' ? sub.taskId?._id : sub.taskId;
      if (!tid) continue;
      const key = String(tid);
      const existing = map.get(key);
      if (!existing || (priority[sub.status] || 0) >= (priority[existing.status] || 0)) {
        map.set(key, sub);
      }
    }
    return map;
  }, [submissions]);

  const filteredTasks = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term)
    );
  }, [tasks, search]);

  const openCreateModal = () => {
    setEditingTask(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title || '',
      description: task.description || '',
      pointsReward: String(task.pointsReward || 50),
      difficulty: task.difficulty || 'medium',
      icon: task.icon || '🌱',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError('');
    setFeedback('');

    const pts = Number(form.pointsReward);
    if (!form.title.trim() || !form.description.trim()) {
      setFormError('Title and description are required.');
      return;
    }
    if (!Number.isInteger(pts) || pts < 1 || pts > 1000) {
      setFormError('Points reward must be a whole number between 1 and 1000.');
      return;
    }

    setSaving(true);
    try {
      if (editingTask) {
        await updateTask(editingTask._id, form);
        setFeedback(`Updated task "${form.title.trim()}".`);
      } else {
        await createTask(form);
        setFeedback(`Created task "${form.title.trim()}".`);
      }
      setModalOpen(false);
      await loadData(difficultyFilter);
    } catch (err) {
      setFormError(err?.message || 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (task) => {
    setError('');
    setFeedback('');
    if (!window.confirm(`Delete "${task.title}"? Blocked if pending or approved submissions exist.`)) {
      return;
    }
    try {
      await deleteTask(task._id);
      setFeedback(`Deleted "${task.title}".`);
      await loadData(difficultyFilter);
    } catch (err) {
      setError(err?.message || 'Could not delete task.');
    }
  };

  return (
    <div className="page-stack">
      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Real-World Action
          </div>
          <h2 className="hero-title">
            Complete <em>Eco Tasks</em> &amp; Earn XP
          </h2>
          <p className="hero-sub">
            Turn environmental knowledge into real-world impact. Upload photo proof for teacher or NGO verification to earn EcoPoints.
          </p>
          <div className="hero-actions">
            {isManager ? (
              <>
                <button type="button" className="hero-btn-solid" onClick={openCreateModal}>
                  + New Eco Task
                </button>
                <Link to="/reviews" className="hero-btn-outline">
                  Review Submissions
                </Link>
              </>
            ) : (
              <Link to="/tasks/upload" className="hero-btn-solid">
                Upload Proof
              </Link>
            )}
          </div>
        </div>
        <div className="hero-stats-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(105px, 1fr))' }}>
          <div className="hero-stat-box">
            <div className="hero-stat-val">{tasks.length}</div>
            <div className="hero-stat-label">Tasks</div>
          </div>
          <div className="hero-stat-box">
            <div className="hero-stat-val">
              {isManager
                ? tasks.filter((t) => t.difficulty === 'hard').length
                : submissions.filter((s) => s.status === 'approved').length}
            </div>
            <div className="hero-stat-label">{isManager ? 'Hard Tier' : 'Approved'}</div>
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
        <ErrorBanner title="Task error" message={error} onRetry={() => loadData(difficultyFilter)} />
      )}

      <div className="card">
        <div className="filter-bar">
          <div className="chip-group" role="group" aria-label="Filter tasks by difficulty">
            {[
              { value: '', label: 'All Levels' },
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                className={`filter-chip${difficultyFilter === item.value ? ' active' : ''}`}
                onClick={() => setDifficultyFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            className="form-input search-input"
            placeholder="Search tasks..."
            aria-label="Search tasks"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading eco-tasks..." />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon="🌱"
          title="No matching eco-tasks"
          description={
            search || difficultyFilter
              ? 'Try clearing your difficulty filter or search term.'
              : 'No eco-tasks have been posted yet.'
          }
          action={
            (search || difficultyFilter) && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearch('');
                  setDifficultyFilter('');
                }}
              >
                Clear Filters
              </button>
            )
          }
        />
      ) : (
        <div className="card-grid-3">
          {filteredTasks.map((task) => {
            const sub = submissionByTaskId.get(String(task._id));
            return (
              <article
                key={task._id}
                className={`eco-card${sub?.status === 'approved' ? ' completed' : ''}`}
              >
                <div className="eco-card-top">
                  <div className="eco-card-icon" aria-hidden="true">
                    {task.icon || '🌱'}
                  </div>
                  <div className="eco-card-badges">
                    <StatusBadge value={task.difficulty} />
                    {sub && <StatusBadge value={sub.status} />}
                  </div>
                </div>

                <h3 className="eco-card-title">{task.title}</h3>
                <p className="eco-card-desc">{task.description}</p>

                <div className="eco-card-footer">
                  <span className="eco-pts">+{task.pointsReward} XP</span>
                  <div className="card-actions">
                    {!isManager && (
                      <>
                        {sub?.status === 'approved' ? (
                          <span className="status-badge badge-green">Verified</span>
                        ) : sub?.status === 'pending' ? (
                          <Link to="/tasks/upload" className="btn btn-secondary btn-sm">
                            View Status
                          </Link>
                        ) : (
                          <Link to={`/tasks/${task._id}/upload`} className="btn btn-primary btn-sm">
                            {sub?.status === 'rejected' ? 'Resubmit Proof' : 'Upload Proof'}
                          </Link>
                        )}
                      </>
                    )}
                    {isManager && (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(task)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(task)}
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

      <Modal
        isOpen={modalOpen}
        title={editingTask ? 'Edit Eco Task' : 'Create Eco Task'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="page-stack" style={{ gap: '0.9rem' }}>
          {formError && <ErrorBanner title="Cannot save task" message={formError} />}
          <div className="form-grid">
            <div className="form-field full">
              <label htmlFor="task-title" className="form-label">
                Task Title
              </label>
              <input
                id="task-title"
                className="form-input"
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="task-pts" className="form-label">
                Points Reward (1–1000)
              </label>
              <input
                id="task-pts"
                type="number"
                min={1}
                max={1000}
                className="form-input"
                value={form.pointsReward}
                onChange={(e) => setForm({ ...form, pointsReward: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="task-diff" className="form-label">
                Difficulty
              </label>
              <select
                id="task-diff"
                className="form-select"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="task-icon" className="form-label">
                Emoji Icon
              </label>
              <input
                id="task-icon"
                className="form-input"
                maxLength={16}
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
              />
            </div>

            <div className="form-field full">
              <label htmlFor="task-desc" className="form-label">
                Description &amp; Instructions
              </label>
              <textarea
                id="task-desc"
                className="form-textarea"
                rows={4}
                maxLength={1000}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
