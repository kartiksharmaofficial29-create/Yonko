import * as React from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IS_ADMIN_APP } from '@/config/appTarget';
import { AppButton } from '@/components/ui/AppButton';
import { useAuth } from '@/store/authStore';

const NAV_ITEMS = [
  { id: 'product', label: 'Product', href: '#product' },
  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
  { id: 'platform', label: 'Platform', href: '#platform' },
  { id: 'roles', label: 'Roles', href: '#roles' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export function BrandWordmark({ dark = false }: { dark?: boolean }) {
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
        <rect width="32" height="32" rx="6" fill="#1C5D43" />
        <circle cx="16" cy="16" r="8.5" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.35" />
        <circle cx="16" cy="16" r="4.5" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.85" />
        <path d="M16 16L21.5 10.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="16" cy="16" r="1.8" fill="#FFFFFF" />
      </svg>
      <span
        className={cn(
          'font-editorial text-[15px] font-bold tracking-tight',
          dark ? 'text-[#F2F3EF]' : 'text-[#111613]'
        )}
      >
        RepairRadar
      </span>
    </span>
  );
}

export function LandingNavbar() {
  const { isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = React.useState(false);
  const [activeId, setActiveId] = React.useState<string>('product');
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  React.useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      Boolean
    ) as HTMLElement[];
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const handleNavClick = (id: string) => {
    setActiveId(id);
    setMobileOpen(false);
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b transition-colors duration-200',
        scrolled
          ? 'border-[#E5E7E2] bg-[#F8F8F6]/95 backdrop-blur-md'
          : 'border-[#E5E7E2]/70 bg-[#F8F8F6]'
      )}
    >
      <div className="container flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to="/" aria-label="RepairRadar Home" className="shrink-0">
            <BrandWordmark />
          </Link>
          <span className="hidden items-center gap-1.5 rounded-[4px] border border-[#E5E7E2] bg-white px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#646B66] xl:inline-flex">
            <span className="h-1.5 w-1.5 rounded-[1px] bg-[#1C5D43]" aria-hidden="true" />
            {IS_ADMIN_APP ? 'ADMIN PORTAL' : 'FIELD APP · STAFF LOGIN'}
          </span>
        </div>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={() => handleNavClick(item.id)}
                className={cn(
                  'rounded-[6px] px-3 py-1.5 text-sm transition-colors duration-150',
                  isActive
                    ? 'font-medium text-[#111613]'
                    : 'text-[#646B66] hover:text-[#111613]'
                )}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated ? (
            <AppButton asChild variant="primary" size="sm">
              <Link to="/dashboard">
                Open Operations Home
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </AppButton>
          ) : IS_ADMIN_APP ? (
            <>
              <Link
                to="/login"
                className="px-3 py-1.5 text-sm font-medium text-[#111613] transition-colors hover:text-[#1C5D43]"
              >
                Admin Log in
              </Link>
              <AppButton asChild variant="primary" size="sm">
                <Link to="/onboarding">Register Company</Link>
              </AppButton>
            </>
          ) : (
            <AppButton asChild variant="primary" size="sm">
              <Link to="/login">Staff Log in</Link>
            </AppButton>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#D1D5CE] bg-white text-[#111613] hover:bg-[#F1F2EE] md:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E5E7E2] bg-white px-5 py-4 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col space-y-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => handleNavClick(item.id)}
                className={cn(
                  'rounded-[6px] px-3 py-2 text-sm',
                  activeId === item.id
                    ? 'bg-[#E9F3EE] font-medium text-[#1C5D43]'
                    : 'text-[#111613] hover:bg-[#F1F2EE]'
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#E5E7E2] pt-4">
            {isAuthenticated ? (
              <AppButton asChild variant="primary" className="col-span-2">
                <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                  Open Operations Home
                </Link>
              </AppButton>
            ) : IS_ADMIN_APP ? (
              <>
                <AppButton asChild variant="outline">
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    Admin Log in
                  </Link>
                </AppButton>
                <AppButton asChild variant="primary">
                  <Link to="/onboarding" onClick={() => setMobileOpen(false)}>
                    Register Company
                  </Link>
                </AppButton>
              </>
            ) : (
              <AppButton asChild variant="primary" className="col-span-2">
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  Staff Log in
                </Link>
              </AppButton>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
