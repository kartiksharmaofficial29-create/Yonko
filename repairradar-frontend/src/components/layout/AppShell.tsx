import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  CheckCheck,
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
import { analyticsService } from '@/api/services';
import { cn, formatDateTime, getInitials } from '@/lib/utils';
import { useAuth } from '@/store/authStore';
import type { NotificationItem, UserRole } from '@/types';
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

function SidebarBrandLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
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
        <span className="text-[17px] font-semibold tracking-tight text-white">
          WAPOL
        </span>
      )}
    </span>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [quickSearch, setQuickSearch] = React.useState('');
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [justSeenIds, setJustSeenIds] = React.useState<number[]>([]);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', user?.id],
    enabled: Boolean(user?.id),
    refetchInterval: 15000,
    staleTime: 5000,
    queryFn: ({ signal }) =>
      analyticsService?.getNotifications
        ? analyticsService.getNotifications(signal)
        : Promise.resolve({ unread_count: 0, results: [] }),
  });

  const markReadMutation = useMutation({
    mutationFn: (payload: { notification_id?: number; mark_all?: boolean }) =>
      analyticsService?.markNotificationsRead
        ? analyticsService.markNotificationsRead(payload)
        : Promise.resolve({ unread_count: 0 }),
    onSuccess: (res, variables) => {
      queryClient.setQueryData(['notifications', user?.id], (prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          unread_count: res?.unread_count ?? 0,
          results: Array.isArray(prev.results)
            ? prev.results.map((item: NotificationItem) =>
                variables.mark_all || item.id === variables.notification_id
                  ? { ...item, is_read: true }
                  : item
              )
            : prev.results,
        };
      });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unreadCount = notificationsQuery.data?.unread_count ?? 0;
  const notificationItems = notificationsQuery.data?.results ?? [];

  const markAllNotificationsSeenSimultaneously = React.useCallback(() => {
    const unreadIds = notificationItems.filter((item) => !item.is_read).map((item) => item.id);
    if (unreadCount === 0 && unreadIds.length === 0) return;

    queryClient.setQueryData(['notifications', user?.id], (prev: any) => {
      if (!prev) return prev;
      return {
        ...prev,
        unread_count: 0,
        results: Array.isArray(prev.results)
          ? prev.results.map((item: NotificationItem) => ({ ...item, is_read: true }))
          : prev.results,
      };
    });
    markReadMutation.mutate({ mark_all: true });
  }, [markReadMutation, notificationItems, queryClient, unreadCount, user?.id]);

  const handleNotificationsOpenChange = (nextOpen: boolean) => {
    setNotificationsOpen(nextOpen);
    if (nextOpen) {
      const unreadIds = notificationItems.filter((item) => !item.is_read).map((item) => item.id);
      if (unreadIds.length > 0) {
        setJustSeenIds(unreadIds);
      }
      if (unreadCount > 0 || unreadIds.length > 0) {
        markAllNotificationsSeenSimultaneously();
      }
    } else {
      setJustSeenIds([]);
      if (unreadCount > 0) {
        markAllNotificationsSeenSimultaneously();
      }
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.is_read) {
      queryClient.setQueryData(['notifications', user?.id], (prev: any) => {
        if (!prev) return prev;
        const nextCount = Math.max(0, (prev.unread_count ?? 1) - 1);
        return {
          ...prev,
          unread_count: nextCount,
          results: Array.isArray(prev.results)
            ? prev.results.map((n: NotificationItem) =>
                n.id === item.id ? { ...n, is_read: true } : n
              )
            : prev.results,
        };
      });
      markReadMutation.mutate({ notification_id: item.id });
    }
    setNotificationsOpen(false);
    setJustSeenIds([]);
    if (item.link_url) {
      navigate(item.link_url);
    }
  };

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
    <div
      className="theme-operations flex min-h-screen bg-[#FAFAFB] text-[#1A1A1A]"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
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
          <Link to="/dashboard" aria-label="WAPOL Overview">
            <SidebarBrandLogo collapsed={collapsed} />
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
          {renderSidebarLinks(false, () => setMobileNavOpen(false))}
        </div>
      </Drawer>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-[#EFEFEF] bg-white px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-white text-[#1A1A1A] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <p className="truncate text-[18px] font-bold leading-tight text-[#1A1A1A]">
                Hi, {user?.full_name || 'Operator'}
              </p>
              <p className="truncate text-xs text-[#8E8E93]">Welcome back to Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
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

            <DropdownMenu open={notificationsOpen} onOpenChange={handleNotificationsOpenChange}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Operational notifications"
                  className={cn(
                    'relative inline-flex h-9 w-9 items-center justify-center rounded-[8px] border bg-white text-[#52525B] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#F5F5F7] hover:text-[#1D1D1F]',
                    notificationsOpen ? 'border-[#1D1D1F] text-[#1D1D1F]' : 'border-[#E5E7EB]'
                  )}
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span
                      data-testid="notification-unread-badge"
                      className="absolute -right-1 -top-1 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#0071E3] px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white tabular-nums"
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-[340px] rounded-[12px] border border-[#E5E7EB] bg-white p-0 shadow-[0_12px_32px_rgba(0,0,0,0.08)] sm:w-[390px]"
              >
                <div className="flex items-center justify-between border-b border-[#F1F5F9] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-[#1D1D1F]">
                      Notifications
                    </span>
                    {(unreadCount > 0 || justSeenIds.length > 0) && (
                      <span className="rounded-full bg-[#EEF5FC] px-2 py-0.5 text-[10.5px] font-semibold text-[#0071E3] tabular-nums">
                        {unreadCount > 0 ? `${unreadCount} unread` : `${justSeenIds.length} new`}
                      </span>
                    )}
                  </div>
                  {notificationItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setJustSeenIds([]);
                        markAllNotificationsSeenSimultaneously();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0071E3] transition-colors hover:text-[#005BB5]"
                    >
                      <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark all read
                    </button>
                  )}
                </div>

                {notificationItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#F5F5F7] text-[#6E6E73]">
                      <Bell className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <p className="mt-2.5 text-xs font-semibold text-[#1D1D1F]">
                      You&apos;re all caught up
                    </p>
                    <p className="mt-1 max-w-[240px] text-[11px] leading-relaxed text-[#6E6E73]">
                      Updates on work orders, supervisor notes, fault reports, and technician availability appear here.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
                    {notificationItems.map((item) => {
                      const isHighlighted = !item.is_read || justSeenIds.includes(item.id);
                      const CategoryIcon =
                        item.category === 'fault_report'
                          ? FilePlus2
                          : item.category === 'technician'
                          ? Users
                          : item.category === 'ticket'
                          ? ClipboardList
                          : Bell;
                      const roleLabel = item.actor_role
                        ? item.actor_role.charAt(0).toUpperCase() + item.actor_role.slice(1)
                        : 'System';

                      return (
                        <DropdownMenuItem
                          key={item.id}
                          onSelect={() => handleNotificationClick(item)}
                          className={cn(
                            'flex cursor-pointer items-start gap-3 rounded-none px-4 py-3 focus:bg-[#F8FAFC]',
                            isHighlighted ? 'bg-[#F8FAFC]/80' : 'bg-white'
                          )}
                        >
                          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-[#F5F5F7] text-[#1D1D1F]">
                            <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1D1D1F]">
                                {isHighlighted && (
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0071E3]"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="line-clamp-1">{item.title}</span>
                              </span>
                              <span className="shrink-0 rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-medium text-[#52525B]">
                                {roleLabel}
                              </span>
                            </div>

                            <p className="line-clamp-2 text-[11.5px] leading-snug text-[#52525B]">
                              {item.message}
                            </p>

                            <div className="flex items-center justify-between pt-0.5 text-[10.5px] text-[#8E8E93]">
                              <span className="truncate">{item.actor_name || roleLabel}</span>
                              <span className="shrink-0 tabular-nums">
                                {formatDateTime(item.created_at)}
                              </span>
                            </div>
                          </div>
                        </DropdownMenuItem>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#F1F5F9] bg-[#FAFAFB] px-4 py-2.5">
                  <span className="text-[11px] text-[#6E6E73]">
                    {notificationItems.length} recent update{notificationItems.length === 1 ? '' : 's'}
                  </span>
                  <Link
                    to="/tickets"
                    onClick={() => setNotificationsOpen(false)}
                    className="text-[11.5px] font-medium text-[#1D1D1F] hover:text-[#0071E3]"
                  >
                    View all work orders &rarr;
                  </Link>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Open account menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#212121] text-xs font-semibold text-white transition-colors hover:bg-[#363636]"
                >
                  {userInitials}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <span className="block truncate font-semibold text-[#1A1A1A]">
                    {user?.full_name}
                  </span>
                  <span className="block truncate font-normal text-[#737373]">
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
        <main className="flex-1 px-5 pb-24 pt-6 sm:px-8 lg:pb-10">
          <div className="mx-auto max-w-[1280px]">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#EFEFEF] bg-white/95 backdrop-blur-sm lg:hidden"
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
