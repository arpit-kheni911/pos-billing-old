import { Navigate, Outlet } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { StationSessionGuard } from './StationSessionGuard';

export function ProtectedRoute() {
  const token = useAppSelector((state) => state.auth.token);
  const stationToken = useAppSelector((state) => state.auth.stationToken);

  if (!stationToken) {
    return <Navigate to="/login-billing-station" replace />;
  }

  if (!token) {
    return <Navigate to="/billing-user-login" replace />;
  }

  return (
    <StationSessionGuard>
      <Outlet />
    </StationSessionGuard>
  );
}
