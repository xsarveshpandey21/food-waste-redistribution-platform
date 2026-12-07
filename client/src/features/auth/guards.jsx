import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageLoader } from '@/components/layout/PageLoader';
import { useAuth } from './AuthContext';

// Requires a signed-in user; otherwise redirects to /login remembering where they were going.
export function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader label="Restoring your session" />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return children ?? <Outlet />;
}

// Requires one of `allowedRoles`; signed-out users go to /login, wrong role goes to /403.
export function RoleRoute({ allowedRoles, children }) {
  const { isAuthenticated, isLoading, role } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader label="Restoring your session" />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (!allowedRoles.includes(role)) {
    return <Navigate to="/403" replace state={{ from: location.pathname }} />;
  }
  return children ?? <Outlet />;
}

// For /login and /register: signed-in users are sent to their dashboard
export function GuestRoute({ children }) {
  const { isAuthenticated, isLoading, role } = useAuth();
  if (isLoading) return <PageLoader label="Restoring your session" />;
  if (isAuthenticated) return <Navigate to={`/${role}`} replace />;
  return children ?? <Outlet />;
}
