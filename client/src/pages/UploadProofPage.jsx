import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getMySubmissions, getTasks, uploadTaskProof } from '../api/taskApi';
import { formatDate, resolveAssetUrl } from '../utils/format';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function UploadProofPage() {
  const { taskId: routeTaskId } = useParams();
  const fileInputRef = useRef(null);

  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(routeTaskId || '');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState('');

  const loadData = async (signal) => {
    setLoading(true);
    setError('');
    try {
      const [taskRes, subRes] = await Promise.all([
        getTasks(undefined, { signal }),
        getMySubmissions({ signal }),
      ]);
      if (signal?.aborted) return;
      const loadedTasks = taskRes?.tasks || [];
      setTasks(loadedTasks);
      setSubmissions(subRes?.submissions || []);

      if (routeTaskId) {
        setSelectedTaskId(routeTaskId);
      } else if (!selectedTaskId && loadedTasks.length > 0) {
        setSelectedTaskId(loadedTasks[0]._id);
      }
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Unable to load tasks or submissions.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeTaskId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectedTask = useMemo(
    () => tasks.find((t) => String(t._id) === String(selectedTaskId)) || null,
    [tasks, selectedTaskId]
  );

  const validateAndAttachFile = (picked) => {
    setError('');
    setSuccess('');
    if (!picked) return;

    if (!ALLOWED_TYPES.includes(picked.type)) {
      setError('Only image files (JPEG, PNG, GIF, WebP) are allowed.');
      return;
    }

    if (picked.size > MAX_FILE_BYTES) {
      setError('File size must be 5 MB or less.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedTaskId) {
      setError('Please select an eco-task first.');
      return;
    }
    if (!file) {
      setError('Please attach a photo proof image before submitting.');
      return;
    }

    setUploading(true);
    try {
      const res = await uploadTaskProof({
        taskId: selectedTaskId,
        file,
        notes,
      });
      setSuccess(res?.message || 'Proof uploaded successfully! Awaiting teacher review.');
      setFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
      setNotes('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadData();
    } catch (err) {
      setError(err?.message || 'Failed to upload proof image.');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading tasks and submission history..." />;
  }

  return (
    <div className="page-stack">
      <div className="filter-bar">
        <Link to="/tasks" className="btn btn-secondary btn-sm">
          ← Back to Eco Tasks
        </Link>
      </div>

      {selectedTask && (
        <section className="task-context-banner">
          <div className="tcb-left">
            <div className="tcb-icon" aria-hidden="true">
              {selectedTask.icon || '🌱'}
            </div>
            <div>
              <div className="tcb-label">Selected Task</div>
              <div className="tcb-name">{selectedTask.title}</div>
              <div style={{ fontSize: '0.84rem', color: '#a9c6aa' }}>
                {selectedTask.description}
              </div>
            </div>
          </div>
          <div className="tcb-pts">
            <div className="tcb-pts-val">{selectedTask.pointsReward}</div>
            <div className="tcb-pts-label">EcoPoints</div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="section-title">Submit Photo Proof</h2>
            <p className="section-sub">
              Accepted formats: JPEG, PNG, GIF, WebP (maximum 5 MB). Points are awarded after teacher or NGO approval.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="page-stack" style={{ gap: '1rem' }}>
          {error && <ErrorBanner title="Upload error" message={error} />}
          {success && (
            <div className="alert alert-success" role="status">
              <span>{success}</span>
            </div>
          )}

          <div className="form-field">
            <label htmlFor="upload-task-select" className="form-label">
              Choose Eco Task
            </label>
            <select
              id="upload-task-select"
              className="form-select"
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              required
            >
              <option value="">Select a task...</option>
              {tasks.map((task) => (
                <option key={task._id} value={task._id}>
                  {task.icon || '🌱'} {task.title} (+{task.pointsReward} XP · {task.difficulty})
                </option>
              ))}
            </select>
          </div>

          <div
            className={`drop-zone${dragOver ? ' drag-over' : ''}${file ? ' has-file' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const dropped = e.dataTransfer?.files?.[0];
              validateAndAttachFile(dropped);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            aria-label="Choose or drop proof image"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => validateAndAttachFile(e.target.files?.[0])}
            />
            {previewUrl ? (
              <>
                <img src={previewUrl} alt="Selected proof preview" className="proof-preview-img" />
                <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--g-mid)' }}>
                  {file?.name} ({((file?.size || 0) / 1024 / 1024).toFixed(2)} MB) — click to replace
                </div>
              </>
            ) : (
              <>
                <div style={{ fontSize: '2.2rem' }} aria-hidden="true">
                  📸
                </div>
                <strong style={{ color: 'var(--g-text)' }}>
                  Click to choose a photo or drag &amp; drop here
                </strong>
                <span className="form-hint">JPEG, PNG, GIF, or WebP · Max 5 MB</span>
              </>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="upload-notes" className="form-label">
              Student Note (optional, max 300 chars)
            </label>
            <textarea
              id="upload-notes"
              className="form-textarea"
              rows={3}
              maxLength={300}
              placeholder="Briefly describe what you did (e.g., location, materials used)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <span className="form-hint">{notes.length} / 300 characters</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
            {file && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setFile(null);
                  if (previewUrl) URL.revokeObjectURL(previewUrl);
                  setPreviewUrl('');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
              >
                Clear Photo
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={uploading}>
              {uploading ? 'Uploading Proof...' : 'Submit Proof for Review'}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="section-title">My Submission History</h3>
            <p className="section-sub">Track review status and reviewer feedback</p>
          </div>
        </div>

        {submissions.length === 0 ? (
          <EmptyState
            icon="📋"
            title="No submissions yet"
            description="Your submitted proof images will appear here with pending, approved, or rejected status."
          />
        ) : (
          <div className="dash-list">
            {submissions.map((sub) => {
              const imgUrl = resolveAssetUrl(sub.proofImageUrl);
              return (
                <div key={sub._id} className="dash-item" style={{ alignItems: 'flex-start' }}>
                  <div className="dash-item-left" style={{ alignItems: 'flex-start' }}>
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={`Proof for ${sub.taskId?.title || 'task'}`}
                        className="proof-thumb"
                        onClick={() => setLightboxUrl(imgUrl)}
                      />
                    )}
                    <div>
                      <div className="dash-item-title">
                        {sub.taskId?.icon || '🌱'} {sub.taskId?.title || 'Eco Task'}
                      </div>
                      <div className="dash-item-meta">
                        Submitted {formatDate(sub.submittedAt)}
                        {sub.taskId?.pointsReward ? ` · Worth +${sub.taskId.pointsReward} XP` : ''}
                      </div>
                      {sub.studentNote && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--g-sub)', marginTop: 4 }}>
                          Your note: &ldquo;{sub.studentNote}&rdquo;
                        </div>
                      )}
                      {sub.reviewerNote && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--g-text)', marginTop: 4 }}>
                          <strong>Reviewer note:</strong> {sub.reviewerNote}
                        </div>
                      )}
                    </div>
                  </div>
                  <StatusBadge value={sub.status} />
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        isOpen={Boolean(lightboxUrl)}
        title="Proof Image Preview"
        onClose={() => setLightboxUrl('')}
      >
        {lightboxUrl && (
          <img
            src={lightboxUrl}
            alt="Full size proof submission"
            style={{ width: '100%', borderRadius: 'var(--r-md)' }}
          />
        )}
      </Modal>
    </div>
  );
}
