import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './auth-context.js';
import { AdminOnlyPage } from '../../pages/admin-only-page.js';

/** Only signed-in users may see the nested routes. Remembers where they were headed. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return <Outlet />;
}

function redirectTarget(state: unknown): string {
  const from = typeof state === 'object' && state !== null ? (state as { from?: unknown }).from : undefined;
  // Only same-site paths, so the redirect cannot be abused to leave the app.
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

/** Login and register pages: signed-in users are sent on to where they were going. */
export function PublicOnly() {
  const { user } = useAuth();
  const location = useLocation();

  if (user) return <Navigate to={redirectTarget(location.state)} replace />;
  return <Outlet />;
}

/** Inside RequireAuth. Signed-in users who are not admins see an explanation instead of the page. */
export function RequireAdmin() {
  const { user } = useAuth();

  if (user?.role !== 'ADMIN') return <AdminOnlyPage />;
  return <Outlet />;
}
