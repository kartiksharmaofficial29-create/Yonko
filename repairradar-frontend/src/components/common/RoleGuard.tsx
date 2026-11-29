import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/store/authStore';
import type { UserRole } from '@/types';
import { AppButton } from '@/components/ui/AppButton';

export function RoleGuard({
  allowedRoles,
  children,
  fallback,
  silent = false,
}: {
  allowedRoles: UserRole[];
  children: ReactNode;
  fallback?: ReactNode;
  silent?: boolean;
}) {
  const { user } = useAuth();

  if (user && allowedRoles.includes(user.role)) {
    return <>{children}</>;
  }

  if (silent) {
    return null;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <div className="mx-auto my-12 max-w-lg rounded-[8px] border border-[#E5E7E2] border-l-[3px] border-l-[#9E3535] bg-white p-6 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#E6D6D6] bg-[#FCF9F9] text-[#9E3535]">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="font-editorial text-lg font-semibold text-[var(--text-primary)]">
        Access Restricted
      </h2>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        Your current account role ({user?.role ?? 'guest'}) does not have permission to view this section.
      </p>
      <div className="mt-5 flex justify-center">
        <AppButton asChild variant="secondary">
          <Link to="/dashboard">Return to Operations Overview</Link>
        </AppButton>
      </div>
    </div>
  );
}
