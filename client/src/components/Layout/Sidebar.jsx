import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getInitials, getRoleLabel } from '../../utils/format';
import {
  BookIcon,
  CloseIcon,
  DashboardIcon,
  LeafLogoIcon,
  LogoutIcon,
  QuizIcon,
  ReviewIcon,
  TaskIcon,
  TrophyIcon,
  UploadIcon,
  UserIcon,
} from '../Icons';

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const isReviewer = user?.role === 'teacher' || user?.role === 'ngo';

  const navLinkClass = ({ isActive }) => `nav-item${isActive ? ' active' : ''}`;

  return (
    <>
      <div
        className={`mobile-overlay${isOpen ? ' open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className={`sidebar${isOpen ? ' open' : ''}`} aria-label="Main navigation">
        <div className="sb-brand">
          <div className="sb-logo">
            <LeafLogoIcon size={22} />
          </div>
          <div>
            <div className="sb-name">EcoQuest</div>
            <div className="sb-tagline">Eco Learning Platform</div>
          </div>
          <button
            type="button"
            className="sb-close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className="sb-nav">
          <div className="nav-label">Learn</div>
          <NavLink to="/dashboard" className={navLinkClass} onClick={onClose}>
            <DashboardIcon />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/lessons" className={navLinkClass} onClick={onClose}>
            <BookIcon />
            <span>Lessons</span>
          </NavLink>
          <NavLink to="/quizzes" className={navLinkClass} onClick={onClose}>
            <QuizIcon />
            <span>Quizzes</span>
          </NavLink>

          <div className="nav-label">Action</div>
          <NavLink to="/tasks" className={navLinkClass} onClick={onClose}>
            <TaskIcon />
            <span>Eco Tasks</span>
          </NavLink>
          {user?.role === 'student' && (
            <NavLink to="/tasks/upload" className={navLinkClass} onClick={onClose}>
              <UploadIcon />
              <span>Upload Proof</span>
            </NavLink>
          )}
          <NavLink to="/leaderboard" className={navLinkClass} onClick={onClose}>
            <TrophyIcon />
            <span>Leaderboard</span>
          </NavLink>

          {isReviewer && (
            <>
              <div className="nav-label">Moderation</div>
              <NavLink to="/reviews" className={navLinkClass} onClick={onClose}>
                <ReviewIcon />
                <span>Review Queue</span>
              </NavLink>
            </>
          )}

          <div className="nav-label">Account</div>
          <NavLink to="/profile" className={navLinkClass} onClick={onClose}>
            <UserIcon />
            <span>Profile</span>
          </NavLink>
          <button type="button" className="nav-item danger" onClick={logout}>
            <LogoutIcon />
            <span>Sign Out</span>
          </button>
        </nav>

        <div className="sb-user">
          <div className="sb-avatar" aria-hidden="true">
            {getInitials(user?.firstName, user?.lastName)}
          </div>
          <div className="sb-user-meta">
            <div className="sb-user-name">
              {user ? `${user.firstName} ${user.lastName}` : 'Account'}
            </div>
            <div className="sb-user-sub">
              {user?.role === 'student'
                ? `Class ${user.classStandard} · ${user.schoolName}`
                : `${getRoleLabel(user?.role)} · ${user?.schoolName || ''}`}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
