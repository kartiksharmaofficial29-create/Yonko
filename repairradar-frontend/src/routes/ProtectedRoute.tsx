import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/store/authStore';
import { isRoleAllowedInCurrentApp } from '@/config/appTarget';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { RoleGuard } from '@/components/common/RoleGuard';
import type { UserRole } from '@/types';

export function ProtectedRoute({ allowedRoles }: { allowedRoles?: UserRole[] }) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="theme-operations min-h-screen bg-[var(--bg-canvas)] p-6 sm:p-10">
        <PageSkeleton />
      </div>
    );
  }

  if (!isAuthenticated || !isRoleAllowedInCurrentApp(user?.role)) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    return (
      <RoleGuard allowedRoles={allowedRoles}>
        <Outlet />
      </RoleGuard>
    );
  }

  return <Outlet />;
}
