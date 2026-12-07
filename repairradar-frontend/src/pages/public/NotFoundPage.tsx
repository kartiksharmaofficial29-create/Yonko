import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { AppButton } from '@/components/ui/AppButton';
import { LandingNavbar, BrandWordmark } from '@/components/landing/LandingNavbar';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/store/authStore';
import { isRoleAllowedInCurrentApp } from '@/config/appTarget';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const hasConsoleAccess = isAuthenticated && isRoleAllowedInCurrentApp(user?.role);

  return (
    <div className="wapol-page theme-light flex min-h-screen flex-col bg-[#F8F8F6] text-[#111613]">
      <LandingNavbar />

      <main className="flex flex-1 items-center justify-center px-4 py-14 sm:px-6 sm:py-20">
        <div className="w-full max-w-[540px] rounded-[12px] border border-[#E5E7EB] bg-white p-6 sm:p-10 shadow-[0_8px_24px_rgba(17,22,19,0.05)]">
          <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-5">
            <BrandWordmark size="md" />
            <span className="rounded-[4px] border border-[#E5E7EB] bg-[#FAFAFB] px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wide text-[#4B5563]">
              404 NOT FOUND
            </span>
          </div>

          <div className="mt-6 space-y-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              We could not find that page
            </h1>
            <p className="text-sm leading-relaxed text-[#4B5563]">
              The URL you opened does not exist on this WAPOL portal or may have been moved. Verify
              the address or return to a primary workspace view.
            </p>
            <div className="rounded-[6px] border border-[#F3F4F6] bg-[#FAFAFB] px-3 py-2 font-mono text-[11px] text-[#6B7280] break-all">
              Requested path: {location.pathname}
            </div>
          </div>

          <div className="mt-7 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[6px] border border-[#D1D5DB] bg-white px-4 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Go Back</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <AppButton asChild variant={hasConsoleAccess ? 'outline' : 'primary'}>
                <Link to="/">
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Return Home</span>
                </Link>
              </AppButton>
              {hasConsoleAccess ? (
                <AppButton asChild variant="primary">
                  <Link to="/dashboard">
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Operations Overview</span>
                  </Link>
                </AppButton>
              ) : (
                <AppButton asChild variant="outline">
                  <Link to="/login">Sign In</Link>
                </AppButton>
              )}
            </div>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
