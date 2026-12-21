import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

function resolvePageTitle(pathname) {
  if (pathname.startsWith('/dashboard')) return 'Dashboard';
  if (pathname.startsWith('/lessons/')) return 'Lesson Detail';
  if (pathname.startsWith('/lessons')) return 'Lessons';
  if (pathname.startsWith('/quizzes')) return 'Quizzes';
  if (pathname.startsWith('/tasks/upload') || /\/tasks\/[^/]+\/upload/.test(pathname)) {
    return 'Upload Proof';
  }
  if (pathname.startsWith('/tasks')) return 'Eco Tasks';
  if (pathname.startsWith('/leaderboard')) return 'Leaderboard';
  if (pathname.startsWith('/reviews')) return 'Review Queue';
  if (pathname.startsWith('/profile')) return 'My Profile';
  return 'EcoQuest';
}

export default function AppLayout() {
  const { sessionNotice, clearSessionNotice } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Sidebar isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <div className="main-area">
        <Topbar
          pageTitle={resolvePageTitle(pathname)}
          onOpenMenu={() => setDrawerOpen(true)}
        />
        <main id="main-content" className="page-content" tabIndex={-1}>
          {sessionNotice && (
            <div className="alert alert-info" role="status" style={{ marginBottom: '1rem' }}>
              <span>{sessionNotice}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearSessionNotice}
              >
                Dismiss
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
