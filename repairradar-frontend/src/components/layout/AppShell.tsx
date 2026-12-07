import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Cog,
  FilePlus2,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  User as UserIcon,
  UserCog,
  Users,
} from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { useAuth } from '@/store/authStore';
import type { UserRole } from '@/types';
import { Drawer } from '@/components/ui/Drawer';
import { NotificationPanel } from '@/components/layout/NotificationPanel';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { canCreateFaultReport } from '@/utils/workflow';

interface NavEntry {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ENTRIES: NavEntry[] = [
  {
    label: 'Overview',
    to: '/dashboard',
    icon: Home,
    roles: ['supervisor', 'technician', 'admin'],
  },
  {
    label: 'Work orders',
    to: '/tickets',
    icon: ClipboardList,
    roles: ['supervisor', 'technician', 'admin'],
  },
  {
    label: 'Fault reports',
    to: '/reports/new',
    icon: FilePlus2,
    roles: ['supervisor', 'admin'],
  },
  {
    label: 'Machines',
    to: '/machines',
    icon: Cog,
    roles: ['supervisor', 'admin'],
  },
  {
    label: 'Staff & Supervisors',
    to: '/staff',
    icon: UserCog,
    roles: ['admin'],
  },
  {
    label: 'Technicians',
    to: '/technicians',
    icon: Users,
    roles: ['supervisor', 'admin'],
  },
  {
    label: 'Supervisor Activity',
    to: '/supervisor-activity',
    icon: Shield,
    roles: ['admin'],
  },
  {
    label: 'Knowledge Base',
    to: '/knowledge-base',
    icon: BookOpen,
    roles: ['supervisor', 'technician', 'admin'],
  },
  {
    label: 'Analytics',
    to: '/analytics',
    icon: BarChart3,
    roles: ['supervisor', 'admin'],
  },
];

function SidebarBrandLogo({
  collapsed,
  organizationName,
}: {
  collapsed: boolean;
  organizationName?: string | null;
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2.5">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="3" y="10" width="4" height="10" rx="2" fill="#A1A1AA" />
        <rect x="10" y="4" width="4" height="16" rx="2" fill="#3B82F6" />
        <rect x="17" y="8" width="4" height="12" rx="2" fill="#FFFFFF" />
      </svg>
      {!collapsed && (
        <span className="min-w-0">
          <span className="block text-[16px] font-bold leading-none tracking-tight text-white">
            WAPOL
          </span>
          {organizationName && (
            <span className="mt-1 block max-w-[148px] truncate text-[11px] font-medium leading-none text-[#9E9E9E]">
              {organizationName}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [quickSearch, setQuickSearch] = React.useState('');

  const allowedEntries = React.useMemo(() => {
    if (!user) return [];
    return NAV_ENTRIES.filter((entry) => entry.roles.includes(user.role));
  }, [user]);

  const mobileBarEntries = React.useMemo(() => {
    const base = [
      { label: 'Overview', to: '/dashboard', icon: Activity },
      { label: 'Work orders', to: '/tickets', icon: ClipboardList },
      ...(canCreateFaultReport(user?.role)
        ? [{ label: 'Report', to: '/reports/new', icon: FilePlus2 }]
        : [{ label: 'References', to: '/knowledge-base', icon: BookOpen }]),
      ...(user?.role === 'supervisor' || user?.role === 'admin'
        ? [{ label: 'Assets', to: '/machines', icon: Cog }]
        : []),
      { label: 'Profile', to: '/profile', icon: UserIcon },
    ];
    return base.slice(0, 5);
  }, [user?.role]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = quickSearch.trim();
    if (!term) {
      navigate('/tickets');
      setMobileNavOpen(false);
      return;
    }
    navigate(`/tickets?search=${encodeURIComponent(term)}`);
    setQuickSearch('');
    setMobileNavOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const userInitials = getInitials(user?.full_name);

  const renderSidebarLinks = (isCollapsed: boolean, onSelect?: () => void) => (
    <nav aria-label="Operations navigation" className="flex-1 overflow-y-auto px-3.5 py-4">
      {!isCollapsed && (
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#737373]">
          MENU
        </p>
      )}
      <div className="space-y-0.5">
        {allowedEntries.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onSelect}
              title={isCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-[8px] px-3 py-2 text-[13px] transition-colors duration-150',
                  isActive
                    ? 'bg-[#363636] font-medium text-white'
                    : 'font-normal text-[#9E9E9E] hover:bg-white/[0.05] hover:text-white',
                  isCollapsed && 'justify-center px-2'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-white' : 'text-[#8C8C8C]'
                    )}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </div>

      {/* Preferences Section matching reference layout */}
      <div className="mt-5 border-t border-white/[0.06] pt-4">
        {!isCollapsed && (
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#737373]">
            PREFERENCES
          </p>
        )}
        <div className="space-y-0.5">
          <NavLink
            to="/profile"
            onClick={onSelect}
            title={isCollapsed ? 'Settings' : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-[8px] px-3 py-2 text-[13px] transition-colors duration-150',
                isActive
                  ? 'bg-[#363636] font-medium text-white'
                  : 'font-normal text-[#9E9E9E] hover:bg-white/[0.05] hover:text-white',
                isCollapsed && 'justify-center px-2'
              )
            }
          >
            <Settings className="h-4 w-4 shrink-0 text-[#8C8C8C]" />
            {!isCollapsed && <span className="truncate">Settings</span>}
          </NavLink>

          <button
            type="button"
            onClick={() => {
              onSelect?.();
              handleLogout();
            }}
            title={isCollapsed ? 'Logout' : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-left text-[13px] font-normal text-[#9E9E9E] transition-colors duration-150 hover:bg-white/[0.05] hover:text-white',
              isCollapsed && 'justify-center px-2'
            )}
          >
            <LogOut className="h-4 w-4 shrink-0 text-[#8C8C8C]" />
            {!isCollapsed && <span className="truncate">Logout</span>}
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="theme-operations flex min-h-screen w-full max-w-full overflow-x-clip bg-[#FAFAFB] text-[#1A1A1A]">
      {/* Desktop Matte Charcoal Sidebar */}
      <aside
        data-testid="app-sidebar"
        className={cn(
          'hidden shrink-0 flex-col border-r border-[#2B2B2B] bg-[#212121] text-[#E5E5E5] transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-hidden',
          collapsed ? 'w-[70px]' : 'w-[234px]'
        )}
      >
        <div
          className={cn(
            'flex h-[70px] items-center px-5',
            collapsed ? 'justify-center px-2' : 'justify-between'
          )}
        >
          <Link to="/dashboard" aria-label="WAPOL Overview" className="min-w-0">
            <SidebarBrandLogo collapsed={collapsed} organizationName={user?.organization_name} />
          </Link>
        </div>

        {renderSidebarLinks(collapsed)}

        <div className="space-y-2 border-t border-white/[0.07] p-3">
          {!collapsed && (
            <Link
              to="/profile"
              className="flex items-center gap-2.5 rounded-[8px] border border-white/[0.06] bg-[#2B2B2B] px-2.5 py-2 transition-colors hover:bg-[#333333]"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#3B3B3B] text-xs font-semibold text-white">
                {userInitials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-white">{user?.full_name}</p>
                <p className="truncate text-[10px] font-medium uppercase tracking-wider text-[#9E9E9E]">
                  {user?.role} · {user?.organization_name || 'Plant'}
                </p>
              </div>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex w-full items-center justify-center gap-1.5 rounded-[6px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-[#9E9E9E] transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <>
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Drawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        side="left"
        title="WAPOL"
        description={user?.organization_name || 'Operations Console'}
      >
        <div className="-mx-5 -my-5 flex h-full flex-col bg-[#212121] text-[#E5E5E5]">
          <form onSubmit={handleSearchSubmit} className="border-b border-white/[0.07] p-3.5 md:hidden">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8E8E93]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search work orders, machines..."
                aria-label="Mobile quick ticket search"
                className="h-10 w-full rounded-[8px] border border-white/[0.08] bg-[#2B2B2B] pl-9 pr-3 text-xs text-white placeholder:text-[#8E8E93] focus:border-white/30 focus:outline-none"
              />
            </div>
          </form>
          {renderSidebarLinks(false, () => setMobileNavOpen(false))}
        </div>
      </Drawer>

      {/* Main Column */}
      <div className="flex min-w-0 w-full flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-[64px] w-full sm:h-[72px] items-center justify-between gap-2.5 sm:gap-4 border-b border-[#EFEFEF] bg-white px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-white text-[#1A1A1A] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <p className="truncate text-[16px] sm:text-[18px] font-bold leading-tight tracking-tight text-[#1A1A1A]">
                Hi, {user?.full_name || 'Operator'}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] sm:text-xs text-[#8E8E93]">
                {user?.organization_name && (
                  <>
                    <span
                      data-testid="header-company-badge"
                      className="max-w-[120px] sm:max-w-[200px] truncate font-semibold text-[#404040]"
                    >
                      {user.organization_name}
                    </span>
                    <span aria-hidden="true" className="text-[#D4D4D4]">
                      ·
                    </span>
                  </>
                )}
                <span className="truncate">Welcome back to Dashboard</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden w-60 items-center md:flex lg:w-72"
            >
              <Search
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8E8E93]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search work orders, machines, assets..."
                aria-label="Quick ticket search"
                className="h-9 w-full rounded-[8px] border border-transparent bg-[#F6F6F7] pl-9 pr-3 text-xs text-[#1A1A1A] placeholder:text-[#8E8E93] focus:border-[#E2E2E5] focus:bg-white focus:outline-none"
              />
            </form>

            <NotificationPanel />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Open account menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#212121] text-xs font-semibold text-white transition-colors hover:bg-[#363636]"
                >
                  {userInitials}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="space-y-0.5">
                  <span className="block truncate font-semibold text-[#1A1A1A]">
                    {user?.full_name}
                  </span>
                  {user?.organization_name && (
                    <span className="block truncate text-[11px] font-medium text-[#525252]">
                      {user.organization_name}
                    </span>
                  )}
                  <span className="block truncate text-[11px] font-normal text-[#737373]">
                    {user?.email} · {user?.role}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">
                    <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Profile &amp; Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={handleLogout}
                  className="text-[#DC2626] focus:bg-[#FEF2F2] focus:text-[#DC2626]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <main className="min-w-0 w-full flex-1 px-3 sm:px-6 lg:px-8 pb-[calc(4.75rem+env(safe-area-inset-bottom))] pt-5 sm:pt-6 lg:pb-10">
          <div className="mx-auto w-full min-w-0 max-w-[1280px] 2xl:max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className={cn(
          'fixed bottom-0 left-0 right-0 z-30 grid border-t border-[#EFEFEF] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden',
          mobileBarEntries.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
        )}
      >
        {mobileBarEntries.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[52px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-medium transition-colors',
                  isActive ? 'text-[#1A1A1A]' : 'text-[#8E8E93]'
                )
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
