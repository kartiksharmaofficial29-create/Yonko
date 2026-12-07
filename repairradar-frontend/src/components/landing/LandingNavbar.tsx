import * as React from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IS_ADMIN_APP, isRoleAllowedInCurrentApp } from '@/config/appTarget';
import { useAuth } from '@/store/authStore';

export function BrandWordmark({
  dark = false,
  tone = 'brand',
  size = 'sm',
  className,
}: {
  dark?: boolean;
  tone?: 'brand' | 'slate';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const markHeight =
    size === 'lg' ? 'h-8 w-auto' : size === 'md' ? 'h-7 w-auto' : 'h-[24px] w-auto';

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src="/wapol-logo.svg"
        alt=""
        width={34}
        height={24}
        decoding="async"
        aria-hidden="true"
        className={cn(markHeight, 'shrink-0 select-none', dark && 'brightness-0 invert')}
      />
      <span
        className={cn(
          size === 'lg' ? 'text-[17px]' : 'text-[15px]',
          'font-bold tracking-tight',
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
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  React.useEffect(() => {
    if (loginOpen) {
      setMobileMenuOpen(false);
    }
  }, [loginOpen]);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <header className="wapol-nav sticky top-0 z-40 backdrop-blur-sm border-b border-[#111613]/[0.08]">
      <div className="wapol-nav-inner">
        <div className="flex items-center md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="wapol-mobile-menu"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-[#111613]/15 bg-white/70 text-[#111613] transition-colors hover:bg-white cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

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

        <Link to="/" className="wapol-wordmark" aria-label="WAPOL home" onClick={closeMobileMenu}>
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
                <Link
                  to="/onboarding"
                  className="wapol-nav-btn-secondary wapol-nav-secondary-desktop"
                >
                  Register Company
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="wapol-mobile-menu"
          className="border-t border-[#111613]/10 bg-[#F8F8F6] px-4 py-3 md:hidden"
        >
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            <a
              href="#problem-section"
              onClick={closeMobileMenu}
              className="flex min-h-[44px] items-center rounded-[4px] px-3 text-sm font-medium text-[#111613] hover:bg-[#EFEFEA]"
            >
              Problem
            </a>
            <a
              href="#how-it-works-section"
              onClick={closeMobileMenu}
              className="flex min-h-[44px] items-center rounded-[4px] px-3 text-sm font-medium text-[#111613] hover:bg-[#EFEFEA]"
            >
              How It Works
            </a>
            <a
              href="#showcase-section"
              onClick={closeMobileMenu}
              className="flex min-h-[44px] items-center rounded-[4px] px-3 text-sm font-medium text-[#111613] hover:bg-[#EFEFEA]"
            >
              Workflows
            </a>
            <a
              href="#roles-section"
              onClick={closeMobileMenu}
              className="flex min-h-[44px] items-center rounded-[4px] px-3 text-sm font-medium text-[#111613] hover:bg-[#EFEFEA]"
            >
              Roles
            </a>
          </nav>

          {!hasValidSession && !loginOpen && IS_ADMIN_APP && (
            <div className="mt-3 border-t border-[#111613]/10 pt-3">
              <Link
                to="/onboarding"
                onClick={closeMobileMenu}
                className="wapol-nav-btn-secondary w-full min-h-[44px] justify-center"
              >
                Register Company
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
