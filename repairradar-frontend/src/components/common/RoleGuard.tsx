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
    <div className="mx-auto my-12 max-w-lg rounded-[10px] border border-[#E5E7EB] bg-white p-6 text-center shadow-[0_1px_3px_rgba(17,22,19,0.04)]">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] text-[#C9252B]">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-[#111827]">
        Access Restricted
      </h2>
      <p className="mt-2 text-sm text-[#4B5563]">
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
