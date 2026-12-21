import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getLessons } from '../api/lessonApi';
import { getTasks, getPendingReviews, getMySubmissions } from '../api/taskApi';
import { getLeaderboard } from '../api/userApi';
import { calculateLevel, formatDate, getInitials, getRoleLabel } from '../utils/format';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';

export default function DashboardPage() {
  const { user, stats, refreshUser } = useAuth();
  const isReviewer = user?.role === 'teacher' || user?.role === 'ngo';

  const [lessons, setLessons] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [leaders, setLeaders] = useState([]);
  const [pendingReviews, setPendingReviews] = useState([]);
  const [mySubmissions, setMySubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async (signal) => {
    setLoading(true);
    setError('');
    try {
      const promises = [
        getLessons(undefined, { signal }),
        getTasks(undefined, { signal }),
        getLeaderboard(undefined, { signal }),
        isReviewer
          ? getPendingReviews('pending', { signal })
          : getMySubmissions({ signal }),
      ];

      const [lessonRes, taskRes, leaderRes, extraRes] = await Promise.all(promises);
      if (signal?.aborted) return;

      setLessons(lessonRes?.lessons || []);
      setTasks(taskRes?.tasks || []);
      setLeaders(leaderRes?.leaderboard || []);
      if (isReviewer) {
        setPendingReviews(extraRes?.submissions || []);
      } else {
        setMySubmissions(extraRes?.submissions || []);
      }
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load dashboard data.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    refreshUser({ signal: controller.signal });
    loadDashboard(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReviewer]);

  if (loading) {
    return <LoadingState message="Loading your EcoQuest dashboard..." />;
  }

  const levelInfo = calculateLevel(user?.totalPoints ?? 0);
  const quizLessons = lessons.filter((l) => l.quiz);

  return (
    <div className="page-stack">
      {error && (
        <ErrorBanner
          title="Could not load some dashboard data"
          message={error}
          onRetry={() => loadDashboard()}
        />
      )}

      {/* ── HERO BANNER ── */}
      <section className="hero-banner">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            {isReviewer
              ? `${getRoleLabel(user?.role)} Portal · ${user?.schoolName || 'EcoQuest'}`
              : `Level ${levelInfo.level} · ${levelInfo.title} · Class ${user?.classStandard}`}
          </div>
          <h2 className="hero-title">
            Welcome back, <em>{user?.firstName || 'Eco Champion'}!</em>
          </h2>
          <p className="hero-sub">
            {isReviewer
              ? 'Manage curriculum lessons, quizzes, and eco-tasks, and review student proof submissions to award verified EcoPoints.'
              : 'Explore NCERT-aligned lessons, test your knowledge with backend-graded quizzes, and complete real-world eco-tasks to climb the leaderboard.'}
          </p>

          {!isReviewer && (
            <div style={{ marginTop: '1rem', maxWidth: 420 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                  color: '#c8e6c9',
                  marginBottom: 6,
                }}
              >
                <span>{levelInfo.title}</span>
                <span>
                  {levelInfo.nextThreshold !== null
                    ? `${levelInfo.xp} / ${levelInfo.nextThreshold} XP`
                    : `${levelInfo.xp} XP · Max Level`}
                </span>
              </div>
              <div className="progress-track dark" aria-label={`Level progress ${levelInfo.progressPct}%`}>
                <div className="progress-fill" style={{ width: `${levelInfo.progressPct}%` }} />
              </div>
            </div>
          )}

          <div className="hero-actions">
            {isReviewer ? (
              <>
                <Link to="/reviews" className="hero-btn-solid">
                  Review Queue ({pendingReviews.length})
                </Link>
                <Link to="/lessons" className="hero-btn-outline">
                  Manage Lessons
                </Link>
                <Link to="/tasks" className="hero-btn-outline">
                  Manage Tasks
                </Link>
              </>
            ) : (
              <>
                <Link to="/lessons" className="hero-btn-solid">
                  Explore Lessons
                </Link>
                <Link to="/tasks/upload" className="hero-btn-outline">
                  Upload Task Proof
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="hero-stats-grid">
          {isReviewer ? (
            <>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{lessons.length}</div>
                <div className="hero-stat-label">Lessons</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{tasks.length}</div>
                <div className="hero-stat-label">Eco Tasks</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{pendingReviews.length}</div>
                <div className="hero-stat-label">Pending</div>
              </div>
            </>
          ) : (
            <>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{user?.totalPoints ?? 0}</div>
                <div className="hero-stat-label">Total XP</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">{stats?.rank ? `#${stats.rank}` : '—'}</div>
                <div className="hero-stat-label">Rank</div>
              </div>
              <div className="hero-stat-box">
                <div className="hero-stat-val">
                  {stats ? `${stats.quizzesCompleted}/${stats.totalQuizzes}` : `0/${quizLessons.length}`}
                </div>
                <div className="hero-stat-label">Quizzes</div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ── STAT CARDS ── */}
      {isReviewer ? (
        <section className="stat-grid" aria-label="Moderation statistics">
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Pending Reviews</span>
              <span className="stat-icon-pill" aria-hidden="true">🕒</span>
            </div>
            <div className="stat-value">{pendingReviews.length}</div>
            <div className="stat-sub">Awaiting verification</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Published Lessons</span>
              <span className="stat-icon-pill" aria-hidden="true">📚</span>
            </div>
            <div className="stat-value">{lessons.length}</div>
            <div className="stat-sub">{quizLessons.length} with linked quizzes</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Active Eco Tasks</span>
              <span className="stat-icon-pill" aria-hidden="true">🌱</span>
            </div>
            <div className="stat-value">{tasks.length}</div>
            <div className="stat-sub">Real-world student challenges</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Active Students</span>
              <span className="stat-icon-pill" aria-hidden="true">🏆</span>
            </div>
            <div className="stat-value">{leaders.length}</div>
            <div className="stat-sub">Ranked on leaderboard</div>
          </div>
        </section>
      ) : (
        <section className="stat-grid" aria-label="Student progress statistics">
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Tasks Approved</span>
              <span className="stat-icon-pill" aria-hidden="true">✅</span>
            </div>
            <div className="stat-value">{stats?.tasksCompleted ?? 0}</div>
            <div className="stat-sub">Verified eco-actions</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Pending Proof</span>
              <span className="stat-icon-pill" aria-hidden="true">⏳</span>
            </div>
            <div className="stat-value">{stats?.tasksPending ?? 0}</div>
            <div className="stat-sub">{stats?.tasksRejected ?? 0} rejected</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Quizzes Done</span>
              <span className="stat-icon-pill" aria-hidden="true">🧠</span>
            </div>
            <div className="stat-value">{stats?.quizzesCompleted ?? 0}</div>
            <div className="stat-sub">of {stats?.totalQuizzes ?? quizLessons.length} available</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-top">
              <span className="stat-label">Eco Level</span>
              <span className="stat-icon-pill" aria-hidden="true">🌿</span>
            </div>
            <div className="stat-value">Lv. {levelInfo.level}</div>
            <div className="stat-sub">{levelInfo.title}</div>
          </div>
        </section>
      )}

      {/* ── MAIN SPLIT GRID ── */}
      <div className="dash-grid-2">
        <div className="page-stack">
          {isReviewer && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h3 className="section-title">Pending Student Proof</h3>
                  <p className="section-sub">Submissions awaiting teacher or NGO review</p>
                </div>
                <Link to="/reviews" className="btn btn-secondary btn-sm">
                  Open Queue
                </Link>
              </div>
              {pendingReviews.length === 0 ? (
                <EmptyState
                  icon="🎉"
                  title="All caught up!"
                  description="There are no pending task submissions right now."
                />
              ) : (
                <div className="dash-list">
                  {pendingReviews.slice(0, 4).map((sub) => (
                    <div key={sub._id} className="dash-item">
                      <div className="dash-item-left">
                        <div className="dash-emoji" aria-hidden="true">
                          {sub.taskId?.icon || '📸'}
                        </div>
                        <div>
                          <div className="dash-item-title">
                            {sub.taskId?.title || 'Deleted Task'}
                          </div>
                          <div className="dash-item-meta">
                            {sub.userId
                              ? `${sub.userId.firstName} ${sub.userId.lastName} · Class ${sub.userId.classStandard}`
                              : 'Unknown student'}{' '}
                            · {formatDate(sub.submittedAt)}
                          </div>
                        </div>
                      </div>
                      <StatusBadge value={sub.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="section-title">Curriculum Lessons</h3>
                <p className="section-sub">Live lessons loaded from MongoDB</p>
              </div>
              <Link to="/lessons" className="btn btn-secondary btn-sm">
                View All
              </Link>
            </div>
            {lessons.length === 0 ? (
              <EmptyState
                icon="📚"
                title="No lessons yet"
                description="Lessons will appear here once added by a teacher or NGO partner."
              />
            ) : (
              <div className="dash-list">
                {lessons.slice(0, 4).map((lesson) => (
                  <Link
                    key={lesson._id}
                    to={`/lessons/${lesson._id}`}
                    className="dash-item"
                    style={{ textDecoration: 'none' }}
                  >
                    <div className="dash-item-left">
                      <div className="dash-emoji" aria-hidden="true">
                        {lesson.icon || '🌿'}
                      </div>
                      <div>
                        <div className="dash-item-title">{lesson.title}</div>
                        <div className="dash-item-meta">
                          Class {lesson.classStandard}
                          {lesson.quiz
                            ? ` · Quiz: ${lesson.quiz.questionCount} Qs (${lesson.quiz.maxPoints} XP)`
                            : ' · No quiz linked'}
                        </div>
                      </div>
                    </div>
                    <span className="btn btn-secondary btn-sm">Open</span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="section-title">Eco Tasks</h3>
                <p className="section-sub">Hands-on environmental activities</p>
              </div>
              <Link to="/tasks" className="btn btn-secondary btn-sm">
                View All
              </Link>
            </div>
            {tasks.length === 0 ? (
              <EmptyState
                icon="🌱"
                title="No eco-tasks available"
                description="Check back soon for new environmental challenges."
              />
            ) : (
              <div className="dash-list">
                {tasks.slice(0, 4).map((task) => (
                  <div key={task._id} className="dash-item">
                    <div className="dash-item-left">
                      <div className="dash-emoji" aria-hidden="true">
                        {task.icon || '🌱'}
                      </div>
                      <div>
                        <div className="dash-item-title">{task.title}</div>
                        <div className="dash-item-meta">
                          +{task.pointsReward} XP · {task.difficulty}
                        </div>
                      </div>
                    </div>
                    {!isReviewer ? (
                      <Link to={`/tasks/${task._id}/upload`} className="btn btn-primary btn-sm">
                        Upload
                      </Link>
                    ) : (
                      <StatusBadge value={task.difficulty} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column */}
        <div className="page-stack">
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="section-title">Top Eco Champions</h3>
                <p className="section-sub">Live student rankings</p>
              </div>
              <Link to="/leaderboard" className="btn btn-secondary btn-sm">
                Full Board
              </Link>
            </div>
            {leaders.length === 0 ? (
              <EmptyState
                icon="🏆"
                title="No rankings yet"
                description="Students earn leaderboard spots by completing quizzes and approved tasks."
              />
            ) : (
              <div className="dash-list">
                {leaders.slice(0, 5).map((entry) => (
                  <div
                    key={entry.id}
                    className="dash-item"
                    style={
                      entry.id === user?.id
                        ? { borderColor: 'var(--g-mid)', background: 'var(--g-light)' }
                        : undefined
                    }
                  >
                    <div className="dash-item-left">
                      <span className="rank-num" style={{ minWidth: 26 }}>
                        #{entry.rank}
                      </span>
                      <div className="sb-avatar" style={{ width: 34, height: 34, fontSize: '0.78rem' }}>
                        {getInitials(entry.firstName, entry.lastName)}
                      </div>
                      <div>
                        <div className="dash-item-title">
                          {entry.name}
                          {entry.id === user?.id ? ' (You)' : ''}
                        </div>
                        <div className="dash-item-meta">
                          Class {entry.classStandard} · {entry.schoolName}
                        </div>
                      </div>
                    </div>
                    <span className="eco-pts">{entry.totalPoints} XP</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {!isReviewer && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h3 className="section-title">Recent Submissions</h3>
                  <p className="section-sub">Latest proof status</p>
                </div>
                <Link to="/tasks/upload" className="btn btn-secondary btn-sm">
                  Submit Proof
                </Link>
              </div>
              {mySubmissions.length === 0 ? (
                <EmptyState
                  icon="📸"
                  title="No submissions yet"
                  description="Upload a photo of a completed eco-task to earn EcoPoints."
                  action={
                    <Link to="/tasks/upload" className="btn btn-primary btn-sm">
                      Upload Proof
                    </Link>
                  }
                />
              ) : (
                <div className="dash-list">
                  {mySubmissions.slice(0, 4).map((sub) => (
                    <div key={sub._id} className="dash-item">
                      <div className="dash-item-left">
                        <div className="dash-emoji" aria-hidden="true">
                          {sub.taskId?.icon || '📸'}
                        </div>
                        <div>
                          <div className="dash-item-title">
                            {sub.taskId?.title || 'Eco Task'}
                          </div>
                          <div className="dash-item-meta">{formatDate(sub.submittedAt)}</div>
                        </div>
                      </div>
                      <StatusBadge value={sub.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
