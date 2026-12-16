import { Navigate, useLocation } from 'react-router-dom';

/**
 * Old bookmarks used `/dashboard/<page>`. Keep `/dashboard` as home only and
 * bounce everything else to the unprefixed path.
 */
export function LegacyDashboardRedirect() {
  const location = useLocation();
  const rest = location.pathname.replace(/^\/dashboard/, '') || '/';
  if (rest === '/') {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to={`${rest}${location.search}${location.hash}`} replace />;
}
