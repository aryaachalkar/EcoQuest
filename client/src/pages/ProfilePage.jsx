import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { updateCurrentUser } from '../api/userApi';
import { calculateLevel, formatDate, getInitials, getRoleLabel } from '../utils/format';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';

const TIERS = [
  { level: 1, title: 'Seedling', min: 0, icon: '🌱' },
  { level: 2, title: 'Sprout', min: 100, icon: '🌿' },
  { level: 3, title: 'Eco Learner', min: 300, icon: '📚' },
  { level: 4, title: 'Green Warrior', min: 600, icon: '🛡️' },
  { level: 5, title: 'Eco Master', min: 1000, icon: '🏆' },
];

export default function ProfilePage() {
  const { user, stats, applyUserUpdate, refreshUser } = useAuth();
  const isStudent = user?.role === 'student';

  const [form, setForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    schoolName: user?.schoolName || '',
    classStandard: String(user?.classStandard || 7),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!user) return;
    setForm({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      schoolName: user.schoolName || '',
      classStandard: String(user.classStandard || 7),
    });
  }, [user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.firstName.trim() || !form.lastName.trim() || !form.schoolName.trim()) {
      setError('First name, last name, and school name cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateCurrentUser({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        schoolName: form.schoolName.trim(),
        classStandard: Number(form.classStandard),
      });
      if (res?.user) {
        applyUserUpdate(res.user);
      }
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const levelInfo = calculateLevel(user?.totalPoints ?? 0);

  return (
    <div className="page-stack">
      <section className="profile-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <div className="profile-avatar-lg" aria-hidden="true">
            {getInitials(user?.firstName, user?.lastName)}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: 4 }}>
              <h2 style={{ color: '#f4f9f4', fontSize: '1.65rem' }}>
                {user?.firstName} {user?.lastName}
              </h2>
              <StatusBadge value={user?.role} label={getRoleLabel(user?.role)} />
            </div>
            <div style={{ color: '#b7d2b8', fontSize: '0.9rem' }}>
              {user?.email} · {user?.rollNumber}
            </div>
            <div style={{ color: '#9ec09f', fontSize: '0.84rem', marginTop: 2 }}>
              {user?.schoolName}
              {isStudent ? ` · Class ${user?.classStandard}` : ''}
              {user?.createdAt ? ` · Joined ${formatDate(user.createdAt)}` : ''}
            </div>
          </div>
        </div>

        {isStudent && (
          <div style={{ minWidth: 220, flex: '0 1 280px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.82rem',
                color: '#d9f0da',
                marginBottom: 6,
                fontWeight: 600,
              }}
            >
              <span>
                Level {levelInfo.level} · {levelInfo.title}
              </span>
              <span>{levelInfo.xp} XP</span>
            </div>
            <div className="progress-track dark">
              <div className="progress-fill" style={{ width: `${levelInfo.progressPct}%` }} />
            </div>
            <div style={{ fontSize: '0.75rem', color: '#a9c6aa', marginTop: 5 }}>
              {levelInfo.nextThreshold !== null
                ? `${levelInfo.nextThreshold - levelInfo.xp} XP to next level`
                : 'Highest EcoQuest level reached!'}
            </div>
          </div>
        )}
      </section>

      {isStudent && (
        <>
          <section className="stat-grid" aria-label="Profile statistics">
            <div className="stat-card">
              <span className="stat-label">Total XP</span>
              <div className="stat-value">{user?.totalPoints ?? 0}</div>
              <div className="stat-sub">Verified EcoPoints</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Leaderboard Rank</span>
              <div className="stat-value">{stats?.rank ? `#${stats.rank}` : '—'}</div>
              <div className="stat-sub">Among all students</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Quizzes Done</span>
              <div className="stat-value">
                {stats ? `${stats.quizzesCompleted}/${stats.totalQuizzes}` : '0/0'}
              </div>
              <div className="stat-sub">Backend-graded</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Tasks Approved</span>
              <div className="stat-value">{stats?.tasksCompleted ?? 0}</div>
              <div className="stat-sub">{stats?.tasksPending ?? 0} pending review</div>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="section-title">EcoQuest Level Tiers</h3>
                <p className="section-sub">Earn XP from quizzes and teacher-verified tasks</p>
              </div>
            </div>
            <div className="tier-grid">
              {TIERS.map((tier) => {
                const unlocked = (user?.totalPoints ?? 0) >= tier.min;
                const active = levelInfo.level === tier.level;
                return (
                  <div
                    key={tier.level}
                    className={`tier-chip${unlocked ? ' unlocked' : ''}${active ? ' active' : ''}`}
                  >
                    <span style={{ fontSize: '1.5rem' }} aria-hidden="true">
                      {tier.icon}
                    </span>
                    <strong style={{ fontSize: '0.86rem' }}>{tier.title}</strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--g-muted)' }}>
                      {tier.min}+ XP
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="section-title">Edit Profile</h3>
            <p className="section-sub">
              Update your name, school, or class. Role, email, roll number, and XP are managed by the server.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="page-stack" style={{ gap: '1rem' }}>
          {error && <ErrorBanner title="Could not update profile" message={error} />}
          {success && (
            <div className="alert alert-success" role="status">
              <span>{success}</span>
            </div>
          )}

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="prof-first" className="form-label">
                First Name
              </label>
              <input
                id="prof-first"
                className="form-input"
                maxLength={60}
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-last" className="form-label">
                Last Name
              </label>
              <input
                id="prof-last"
                className="form-input"
                maxLength={60}
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-school" className="form-label">
                School / Organization
              </label>
              <input
                id="prof-school"
                className="form-input"
                maxLength={120}
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-class" className="form-label">
                Class Standard
              </label>
              <select
                id="prof-class"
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
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
