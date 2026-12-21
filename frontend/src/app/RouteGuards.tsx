import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { PlatformRole } from '@wedora/shared';
import { defaultDashboardForUser, hasPlatformRole, useAuth } from '../auth/auth-context';
import { useLocale } from '../i18n/locale';

function AuthLoadingScreen() {
  const { t } = useLocale();
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f6f3fb] text-slate-600 text-sm">
      {t.auth.checkingSession}
    </div>
  );
}

export function RequireAuth() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <Outlet />;
}

export function RequirePlatformRole({ allowed }: { allowed: PlatformRole[] }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!hasPlatformRole(user, allowed)) {
    return <Navigate to={defaultDashboardForUser(user)} replace />;
  }

  return <Outlet />;
}
