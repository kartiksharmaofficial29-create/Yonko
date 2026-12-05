import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { IS_ADMIN_APP, isRoleAllowedInCurrentApp } from '@/config/appTarget';
import { useAuth } from '@/store/authStore';

export function BrandWordmark({
  dark = false,
  tone = 'brand',
}: {
  dark?: boolean;
  tone?: 'brand' | 'slate';
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="22"
        height="22"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="6"
          fill={tone === 'slate' ? '#334155' : '#1C5D43'}
        />
        <circle cx="16" cy="16" r="8.5" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.35" />
        <circle cx="16" cy="16" r="4.5" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.85" />
        <path d="M16 16L21.5 10.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="16" cy="16" r="1.8" fill="#FFFFFF" />
      </svg>
      <span
        className={cn(
          'text-[15px] font-bold tracking-tight',
          tone === 'brand' && 'font-editorial',
          dark ? 'text-[#F8FAFC]' : 'text-[#111613]'
        )}
      >
        WAPOL
      </span>
    </span>
  );
}

export function LandingNavbar({
  loginOpen = false,
}: {
  loginOpen?: boolean;
}) {
  const { user, isAuthenticated } = useAuth();
  const hasValidSession = isAuthenticated && isRoleAllowedInCurrentApp(user?.role);

  return (
    <header className="wapol-nav sticky top-0 z-40 backdrop-blur-sm border-b border-[#111613]/[0.08]">
      <div className="wapol-nav-inner">
        <nav className="wapol-nav-links" aria-label="Primary Navigation">
          <a href="#problem-section" className="hover:text-[#525A55] transition-colors whitespace-nowrap">
            Problem
          </a>
          <a href="#how-it-works-section" className="hover:text-[#525A55] transition-colors whitespace-nowrap">
            How It Works
          </a>
          <a href="#showcase-section" className="hover:text-[#525A55] transition-colors whitespace-nowrap">
            Workflows
          </a>
          <a href="#roles-section" className="hover:text-[#525A55] transition-colors whitespace-nowrap">
            Roles
          </a>
        </nav>

        <Link to="/" className="wapol-wordmark" aria-label="WAPOL home">
          WAPOL
        </Link>

        <div className="wapol-nav-actions">
          {hasValidSession ? (
            <Link to="/dashboard" className="wapol-nav-btn-primary">
              Dashboard
            </Link>
          ) : loginOpen ? (
            <Link to="/" className="wapol-nav-btn-primary">
              Back to home
            </Link>
          ) : (
            <>
              <Link to="/login" className="wapol-nav-btn-primary">
                Log in
              </Link>
              {IS_ADMIN_APP && (
                <Link to="/onboarding" className="wapol-nav-btn-secondary">
                  Register Company
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
