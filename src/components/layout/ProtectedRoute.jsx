import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_HOME_ROUTES } from '@/lib/constants';
import { LoadingState } from '@/components/common/StateBlocks';

export function ProtectedRoute({ allowedRoles }) {
  const { profile, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingState label="Verifying your session..." />
      </div>
    );
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to={ROLE_HOME_ROUTES[profile.role] || '/'} replace />;
  }

  return <Outlet />;
}
