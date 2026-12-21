import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { getRoleLabel } from '../utils/format';

/**
 * Temporary shell view for Stage 2 / Stage 3 routes so navigation works
 * end-to-end without displaying any fake data.
 */
export default function StagePlaceholderPage({ title, stage, description }) {
  const { user, stats } = useAuth();

  return (
    <section className="card stage-placeholder">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h2>{title}</h2>
        <StatusBadge value="pending" label={`Planned in ${stage}`} />
      </div>
      <p>{description}</p>
      {user && (
        <div className="alert alert-info">
          <div>
            <strong>Authenticated session verified:</strong> {user.firstName} {user.lastName} (
            {getRoleLabel(user.role)})
            {stats && (
              <span>
                {' '}
                · Quizzes completed: {stats.quizzesCompleted} · Tasks approved:{' '}
                {stats.tasksCompleted}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
