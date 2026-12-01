import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Cog,
  FilePlus2,
  LogOut,
  Menu,
  Plus,
  Search,
  Shield,
  User as UserIcon,
  UserCog,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { IS_ADMIN_APP } from '@/config/appTarget';
import { useAuth } from '@/store/authStore';
import type { UserRole } from '@/types';
import { BrandWordmark } from '@/components/landing/LandingNavbar';
import { Avatar } from '@/components/ui/Avatar';
import { AppButton } from '@/components/ui/AppButton';
import { Drawer } from '@/components/ui/Drawer';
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
    icon: Activity,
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
    roles: ['admin'],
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
      return;
    }
    navigate(`/tickets?search=${encodeURIComponent(term)}`);
    setQuickSearch('');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderSidebarLinks = (isCollapsed: boolean, onSelect?: () => void) => (
    <nav aria-label="Operations navigation" className="flex-1 space-y-1 px-3 py-4">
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
                'flex items-center gap-3 rounded-[6px] px-3 py-2 text-sm transition-colors duration-150',
                isActive
                  ? 'bg-[#E9F3EE] font-medium text-[#1C5D43]'
                  : 'text-[#646B66] hover:bg-[#EFEFEA] hover:text-[#111613]',
                isCollapsed && 'justify-center px-2'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive ? 'text-[#1C5D43]' : 'text-[#646B66]'
                  )}
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="theme-operations flex min-h-screen bg-[#F8F8F6] text-[#111613]">
      {/* Desktop Light Precision Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-[#E5E7E2] bg-[#F4F5F2] transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[68px]' : 'w-[228px]'
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-[#E5E7E2] px-4',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <Link to="/dashboard" aria-label="RepairRadar Overview">
            {collapsed ? (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#1C5D43] font-mono text-xs font-bold text-white">
                RR
              </span>
            ) : (
              <BrandWordmark />
            )}
          </Link>
        </div>

        {renderSidebarLinks(collapsed)}

        <div className="space-y-2 border-t border-[#E5E7E2] p-3">
          {!collapsed && (
            <Link
              to="/profile"
              className="flex items-center gap-2.5 rounded-[6px] border border-[#E5E7E2] bg-white px-2.5 py-2 transition-colors hover:border-[#C5DDD1]"
            >
              <Avatar name={user?.full_name} src={user?.avatar_url} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-[#111613]">{user?.full_name}</p>
                <p className="truncate font-mono text-[10px] uppercase text-[#646B66]">
                  {user?.role} · {user?.organization_name || 'Plant'}
                </p>
              </div>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex w-full items-center justify-center gap-1.5 rounded-[6px] border border-[#E5E7E2] bg-white px-2.5 py-1.5 text-xs text-[#646B66] transition-colors hover:text-[#111613]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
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
        title="RepairRadar"
        description={user?.organization_name || 'Operations Console'}
      >
        <div className="-mx-5 -my-5 flex h-full flex-col bg-[#F8F8F6]">
          {renderSidebarLinks(false, () => setMobileNavOpen(false))}
        </div>
      </Drawer>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">

        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E5E7E2] bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[#D1D5CE] bg-white text-[#111613] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <form
              onSubmit={handleSearchSubmit}
              className="relative flex w-full max-w-md items-center"
            >
              <Search
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#646B66]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search work orders, machines, assets..."
                aria-label="Quick ticket search"
                className="h-9 w-full rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] pl-8 pr-3 text-xs text-[#111613] placeholder:text-[#646B66] focus:border-[#1C5D43] focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            {canCreateFaultReport(user?.role) && (
              <AppButton asChild variant="primary" size="sm" className="hidden sm:inline-flex">
                <Link to="/reports/new">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Fault Report
                </Link>
              </AppButton>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Operational notifications"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] text-[#111613] transition-colors hover:bg-[#F1F2EE]"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>System Notifications</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-3 py-3 text-xs leading-relaxed text-[#646B66]">
                  Live push notifications are not configured on this API build. Check{' '}
                  <Link
                    to="/tickets"
                    className="font-medium text-[#1C5D43] underline-offset-2 hover:underline"
                  >
                    Work orders
                  </Link>{' '}
                  for real-time queue status.
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Open account menu"
                  className="flex items-center gap-2 rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] py-1 pl-1.5 pr-2.5 transition-colors hover:bg-[#F1F2EE]"
                >
                  <Avatar name={user?.full_name} src={user?.avatar_url} size="sm" />
                  <span className="hidden max-w-[130px] truncate text-xs font-medium text-[#111613] sm:inline">
                    {user?.full_name}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <span className="block truncate text-[#111613] font-semibold">
                    {user?.full_name}
                  </span>
                  <span className="block truncate font-normal text-[#646B66]">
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
        <main className="flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-[1260px]">
            {/* Prominent Company Workspace Banner displayed above every dashboard & view */}
            <div
              data-testid="company-workspace-banner"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#C5DDD1] bg-[#E9F3EE] px-4 py-2.5 shadow-[0_1px_2px_rgba(17,22,19,0.04)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#1C5D43] text-white">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1C5D43]">
                    {IS_ADMIN_APP ? 'ADMIN APP · COMPANY WORKSPACE' : 'FIELD APP · COMPANY WORKSPACE'}
                  </span>
                  <span className="block truncate font-editorial text-base font-bold text-[#0C0D0B] sm:text-lg">
                    {user?.organization_name || 'Company Workspace'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-[4px] border border-[#C5DDD1] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1C5D43]">
                  {user?.role}
                </span>
              </div>
            </div>
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar matching reference artboards 5 & 6 */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#E5E7E2] bg-white/95 backdrop-blur-sm lg:hidden"
      >
        {mobileBarEntries.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors',
                  isActive ? 'text-[#1C5D43]' : 'text-[#646B66]'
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
