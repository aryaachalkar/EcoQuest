import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingState from './LoadingState';
import ErrorBanner from './ErrorBanner';

/**
 * Guards routes requiring authentication and optional role membership.
 */
export default function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="page-content">
        <LoadingState message="Checking your EcoQuest session..." />
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return (
      <div className="card">
        <ErrorBanner
          title="Access restricted"
          message={`Your account role (${user?.role}) does not have permission to view this page.`}
        />
      </div>
    );
  }

  return <Outlet />;
}
