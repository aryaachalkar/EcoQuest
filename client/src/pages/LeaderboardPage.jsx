import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getLeaderboard } from '../api/userApi';
import { getInitials } from '../utils/format';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [leaders, setLeaders] = useState([]);
  const [classFilter, setClassFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLeaderboard = async (selectedClass = classFilter, signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await getLeaderboard(selectedClass || undefined, { signal });
      if (signal?.aborted) return;
      setLeaders(res?.leaderboard || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load leaderboard.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadLeaderboard(classFilter, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classFilter]);

  const filteredLeaders = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return leaders;
    return leaders.filter(
      (entry) =>
        entry.name.toLowerCase().includes(term) ||
        (entry.schoolName || '').toLowerCase().includes(term)
    );
  }, [leaders, search]);

  const topThree = leaders.slice(0, 3);
  const myEntry = leaders.find((entry) => String(entry.id) === String(user?.id));

  // Display order: 2nd, 1st, 3rd (matches original EcoQuest podium)
  const podiumOrder = [
    topThree[1] ? { ...topThree[1], place: 2 } : null,
    topThree[0] ? { ...topThree[0], place: 1 } : null,
    topThree[2] ? { ...topThree[2], place: 3 } : null,
  ].filter(Boolean);

  return (
    <div className="page-stack">
      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            Live Rankings
          </div>
          <h2 className="hero-title">
            Rise to the top, <em>Eco Champion!</em>
          </h2>
          <p className="hero-sub">
            Rankings update directly from MongoDB as students complete backend-graded quizzes and earn teacher-approved EcoPoints.
          </p>
        </div>

        <div className="hero-stats-grid">
          <div className="hero-stat-box">
            <div className="hero-stat-val">{leaders.length}</div>
            <div className="hero-stat-label">Students</div>
          </div>
          <div className="hero-stat-box">
            <div className="hero-stat-val">{leaders[0]?.totalPoints ?? 0}</div>
            <div className="hero-stat-label">Top XP</div>
          </div>
          <div className="hero-stat-box">
            <div className="hero-stat-val">{myEntry ? `#${myEntry.rank}` : '—'}</div>
            <div className="hero-stat-label">Your Rank</div>
          </div>
        </div>
      </section>

      <div className="card">
        <div className="filter-bar">
          <div className="chip-group" role="group" aria-label="Filter leaderboard by class">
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
            placeholder="Search student or school..."
            aria-label="Search student or school"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Could not load leaderboard"
          message={error}
          onRetry={() => loadLeaderboard(classFilter)}
        />
      )}

      {loading ? (
        <LoadingState message="Loading live leaderboard..." />
      ) : leaders.length === 0 ? (
        <EmptyState
          icon="🏆"
          title="No students ranked yet"
          description="No student entries match this class filter."
        />
      ) : (
        <>
          {podiumOrder.length > 0 && !search && (
            <section className="podium-section">
              <h3 className="section-title">Top Eco Champions Podium</h3>
              <p className="section-sub">
                {classFilter ? `Class ${classFilter} leaders` : 'Overall school-wide leaders'}
              </p>
              <div className="podium-stage">
                {podiumOrder.map((entry) => (
                  <div key={entry.id} className={`podium-person rank-${entry.place}`}>
                    <div aria-hidden="true" style={{ fontSize: '1.2rem' }}>
                      {entry.place === 1 ? '🥇' : entry.place === 2 ? '🥈' : '🥉'}
                    </div>
                    <div className="podium-avatar">
                      {getInitials(entry.firstName, entry.lastName)}
                    </div>
                    <div className="podium-name">
                      {entry.name}
                      {String(entry.id) === String(user?.id) ? ' (You)' : ''}
                    </div>
                    <div className="podium-school">{entry.schoolName}</div>
                    <div className="podium-pts">{entry.totalPoints} XP</div>
                    <div className={`podium-block b${entry.place}`}>{entry.place}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="section-title">Full Rankings</h3>
                <p className="section-sub">
                  Showing {filteredLeaders.length} student{filteredLeaders.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
            {filteredLeaders.length === 0 ? (
              <EmptyState
                icon="🔍"
                title="No matches"
                description="No student or school matches your search query."
              />
            ) : (
              <div className="table-wrap">
                <table className="eco-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Student</th>
                      <th>School</th>
                      <th>Class</th>
                      <th>Quizzes</th>
                      <th>Tasks</th>
                      <th>Total XP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeaders.map((entry) => {
                      const isMe = String(entry.id) === String(user?.id);
                      return (
                        <tr key={entry.id} className={isMe ? 'is-me' : undefined}>
                          <td>
                            <span className="rank-num">#{entry.rank}</span>
                          </td>
                          <td>
                            <strong>{entry.name}</strong>
                            {isMe && (
                              <span
                                className="status-badge badge-green"
                                style={{ marginLeft: '0.45rem' }}
                              >
                                You
                              </span>
                            )}
                          </td>
                          <td>{entry.schoolName}</td>
                          <td>Class {entry.classStandard}</td>
                          <td>{entry.quizzesCompleted}</td>
                          <td>{entry.tasksCompleted}</td>
                          <td className="eco-pts">{entry.totalPoints} XP</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
