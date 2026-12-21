import { useEffect, useState } from 'react';
import { getPendingReviews, reviewSubmission } from '../api/taskApi';
import { formatDate, resolveAssetUrl } from '../utils/format';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

export default function ReviewQueuePage() {
  const [statusTab, setStatusTab] = useState('pending');
  const [submissions, setSubmissions] = useState([]);
  const [notesById, setNotesById] = useState({});
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState('');

  const loadQueue = async (status = statusTab, signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await getPendingReviews(status, { signal });
      if (signal?.aborted) return;
      setSubmissions(res?.submissions || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Unable to load review queue.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadQueue(statusTab, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusTab]);

  const handleDecision = async (submissionId, decision) => {
    setError('');
    setFeedback('');
    setBusyId(submissionId);
    try {
      const res = await reviewSubmission(submissionId, {
        status: decision,
        reviewerNote: notesById[submissionId] || '',
      });
      const pts = res?.submission?.pointsAwarded ?? 0;
      setFeedback(
        decision === 'approved'
          ? `Submission approved and +${pts} XP awarded to student.`
          : 'Submission rejected.'
      );
      await loadQueue(statusTab);
    } catch (err) {
      setError(err?.message || 'Review action failed.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="page-stack">
      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Teacher &amp; NGO Moderation
          </div>
          <h2 className="hero-title">
            Review <em>Student Proof</em>
          </h2>
          <p className="hero-sub">
            Verify submitted environmental actions. EcoPoints are awarded atomically on the backend only when a submission is approved.
          </p>
        </div>
        <div className="hero-stats-grid" style={{ gridTemplateColumns: 'repeat(1, minmax(120px, 1fr))' }}>
          <div className="hero-stat-box">
            <div className="hero-stat-val">{submissions.length}</div>
            <div className="hero-stat-label">{statusTab}</div>
          </div>
        </div>
      </section>

      <div className="card">
        <div className="chip-group" role="tablist" aria-label="Submission status filter">
          {[
            { value: 'pending', label: 'Pending Review' },
            { value: 'approved', label: 'Approved' },
            { value: 'rejected', label: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={statusTab === tab.value}
              className={`filter-chip${statusTab === tab.value ? ' active' : ''}`}
              onClick={() => {
                setFeedback('');
                setStatusTab(tab.value);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="alert alert-success" role="status">
          <span>{feedback}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFeedback('')}>
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <ErrorBanner title="Review queue error" message={error} onRetry={() => loadQueue(statusTab)} />
      )}

      {loading ? (
        <LoadingState message={`Loading ${statusTab} submissions...`} />
      ) : submissions.length === 0 ? (
        <EmptyState
          icon="✅"
          title={`No ${statusTab} submissions`}
          description={
            statusTab === 'pending'
              ? 'All student proof submissions have been reviewed!'
              : `No submissions currently have "${statusTab}" status.`
          }
        />
      ) : (
        <div className="page-stack">
          {submissions.map((sub) => {
            const imgUrl = resolveAssetUrl(sub.proofImageUrl);
            const student = sub.userId;
            const task = sub.taskId;
            const isBusy = busyId === sub._id;

            return (
              <article key={sub._id} className="review-card">
                <div
                  className="review-image-box"
                  onClick={() => imgUrl && setLightboxUrl(imgUrl)}
                  role="button"
                  tabIndex={0}
                  aria-label="Inspect full proof photo"
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && imgUrl) {
                      e.preventDefault();
                      setLightboxUrl(imgUrl);
                    }
                  }}
                >
                  {imgUrl ? (
                    <img src={imgUrl} alt={`Proof for ${task?.title || 'task'}`} />
                  ) : (
                    <span className="form-hint">No image</span>
                  )}
                </div>

                <div className="page-stack" style={{ gap: '0.7rem' }}>
                  <div className="section-header">
                    <div>
                      <h3 className="eco-card-title">
                        {task ? `${task.icon || '🌱'} ${task.title}` : 'Deleted Task'}
                      </h3>
                      <p className="section-sub">
                        {student
                          ? `${student.firstName} ${student.lastName} (${student.rollNumber}) · Class ${student.classStandard} · ${student.schoolName}`
                          : 'Unknown student'}
                      </p>
                    </div>
                    <div className="eco-card-badges">
                      <StatusBadge value={sub.status} />
                      {task?.pointsReward && (
                        <StatusBadge value="student" label={`+${task.pointsReward} XP`} />
                      )}
                    </div>
                  </div>

                  <div className="form-hint">Submitted on {formatDate(sub.submittedAt)}</div>

                  {sub.studentNote && (
                    <div className="alert alert-info">
                      <span>
                        <strong>Student note:</strong> {sub.studentNote}
                      </span>
                    </div>
                  )}

                  {sub.status === 'pending' ? (
                    <>
                      <div className="form-field">
                        <label htmlFor={`note-${sub._id}`} className="form-label">
                          Reviewer Feedback (optional, max 500 chars)
                        </label>
                        <input
                          id={`note-${sub._id}`}
                          className="form-input"
                          maxLength={500}
                          placeholder="Great work! / Please upload a clearer photo."
                          value={notesById[sub._id] || ''}
                          onChange={(e) =>
                            setNotesById((prev) => ({ ...prev, [sub._id]: e.target.value }))
                          }
                        />
                      </div>

                      <div className="card-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={isBusy || !task}
                          onClick={() => handleDecision(sub._id, 'approved')}
                        >
                          {isBusy ? 'Processing...' : `Approve (+${task?.pointsReward ?? 0} XP)`}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          disabled={isBusy}
                          onClick={() => handleDecision(sub._id, 'rejected')}
                        >
                          Reject
                        </button>
                      </div>
                      {!task && (
                        <span className="form-error">
                          The associated task was deleted; this submission can only be rejected.
                        </span>
                      )}
                    </>
                  ) : (
                    sub.reviewerNote && (
                      <div style={{ fontSize: '0.88rem', color: 'var(--g-sub)' }}>
                        <strong>Reviewer feedback:</strong> {sub.reviewerNote}
                      </div>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(lightboxUrl)}
        title="Student Proof Inspection"
        onClose={() => setLightboxUrl('')}
      >
        {lightboxUrl && (
          <img
            src={lightboxUrl}
            alt="Full size proof image"
            style={{ width: '100%', borderRadius: 'var(--r-md)' }}
          />
        )}
      </Modal>
    </div>
  );
}
