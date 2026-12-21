import { useAuth } from '../../context/AuthContext';
import { getGreeting, getRoleLabel } from '../../utils/format';
import StatusBadge from '../StatusBadge';
import { MenuIcon } from '../Icons';

export default function Topbar({ pageTitle, onOpenMenu }) {
  const { user } = useAuth();
  const greeting = getGreeting();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="hamburger-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <MenuIcon />
        </button>
        <div>
          <div className="topbar-greeting">
            {user?.firstName ? `${greeting}, ${user.firstName}!` : greeting}
          </div>
          <h1 className="topbar-title">{pageTitle}</h1>
        </div>
      </div>

      <div className="topbar-right">
        <span className="role-pill-desktop">
          <StatusBadge value={user?.role} label={getRoleLabel(user?.role)} />
        </span>
        {user?.role === 'student' && (
          <div className="xp-pill" aria-label={`Total points: ${user.totalPoints ?? 0}`}>
            <span aria-hidden="true">🌿</span>
            <span>{user.totalPoints ?? 0} XP</span>
          </div>
        )}
      </div>
    </header>
  );
}
