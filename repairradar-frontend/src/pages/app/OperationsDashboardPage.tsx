import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ChevronRight,
  ClipboardList,
  Cog,
  FilePlus2,
  Shield,
  UserCog,
  Users,
  Wrench,
  Sparkles,
} from 'lucide-react';
import {
  dashboardService,
  ticketsService,
  faultReportsService,
  techniciansService,
  authService,
} from '@/api/services';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { Avatar } from '@/components/ui/Avatar';
import {
  AppBadge,
  AvailabilityBadge,
  PriorityBadge,
  StatusBadge,
} from '@/components/ui/AppBadge';

export function OperationsDashboardPage() {
  useDocumentTitle('Operations Console');
  const { user } = useAuth();

  const isTechnician = user?.role === 'technician';
  const isSupervisorOrAdmin = user?.role === 'supervisor' || user?.role === 'admin';

  // Supervisor & Admin high-level metrics
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    enabled: isSupervisorOrAdmin,
    queryFn: ({ signal }) => dashboardService.getOverview(signal),
  });

  // Recent tickets query (role-scoped by backend)
  const recentTicketsQuery = useQuery({
    queryKey: ['dashboard', 'recent-tickets', user?.role],
    queryFn: ({ signal }) => ticketsService.list({ page_size: 6, ordering: '-created_at' }, signal),
  });

  // Awaiting fault reports (Supervisor & Admin)
  const pendingReportsQuery = useQuery({
    queryKey: ['dashboard', 'pending-reports'],
    enabled: isSupervisorOrAdmin,
    queryFn: ({ signal }) => faultReportsService.list({ page_size: 4 }, signal),
  });

  // Available technicians list (Supervisor & Admin)
  const techniciansQuery = useQuery({
    queryKey: ['dashboard', 'technicians'],
    enabled: isSupervisorOrAdmin,
    queryFn: ({ signal }) => techniciansService.list({ page_size: 6 }, signal),
  });

  // Company staff list (Admin only)
  const staffQuery = useQuery({
    queryKey: ['dashboard', 'company-staff'],
    enabled: user?.role === 'admin',
    queryFn: ({ signal }) => authService.listStaff(undefined, signal),
  });

  const firstName = user?.full_name?.split(' ')[0] ?? 'Operator';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  // TECHNICIAN DASHBOARD
  if (isTechnician) {
    const assignedTickets = recentTicketsQuery.data?.results ?? [];
    const inProgressCount = assignedTickets.filter((t) => t.status === 'in_progress').length;
    const resolvedCount = assignedTickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;
    const criticalCount = assignedTickets.filter((t) => t.priority === 'critical' || t.priority === 'high').length;

    return (
      <div className="space-y-6">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-[#C5DDD1] bg-[#E9F3EE] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1C5D43]">
                <Building2 className="h-3 w-3" aria-hidden="true" />
                {user?.organization_name || 'Company Workspace'}
              </span>
              <span className="rounded border border-[#CC8D00] bg-[#FFF8EB] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#996A00]">
                TECHNICIAN WORKSPACE
              </span>
              <span className="font-mono text-xs text-[#545851]">{todayLabel}</span>
            </div>
            <h1 className="mt-1 font-editorial text-2xl font-bold tracking-tight text-[#0C0D0B] sm:text-3xl">
              Operational Queue: {user?.full_name}
            </h1>
            <p className="mt-1 text-xs text-[#545851]">
              View assigned plant work orders, execute diagnostic checklists, and record resolution notes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <AppButton asChild variant="outline" size="sm">
              <Link to="/knowledge-base">
                Safety Reference
              </Link>
            </AppButton>
            <AppButton asChild variant="primary" size="sm" className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]">
              <Link to="/tickets">
                <ClipboardList className="h-4 w-4 mr-1.5" aria-hidden="true" />
                View Full Queue ({recentTicketsQuery.data?.count ?? assignedTickets.length})
              </Link>
            </AppButton>
          </div>
        </header>

        {/* Technician Metric Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AppCard className="py-3.5 border-l-4 border-l-[#FFB000]">
            <span className="block text-xs font-semibold text-[#545851]">My Active Work Orders</span>
            <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
              {recentTicketsQuery.data?.count ?? assignedTickets.length}
            </span>
          </AppCard>
          <AppCard className="py-3.5 border-l-4 border-l-[#FF4D4D]">
            <span className="block text-xs font-semibold text-[#545851]">Urgent (Critical / High)</span>
            <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
              {criticalCount}
            </span>
          </AppCard>
          <AppCard className="py-3.5 border-l-4 border-l-[#CC8D00]">
            <span className="block text-xs font-semibold text-[#545851]">Currently In Progress</span>
            <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
              {inProgressCount}
            </span>
          </AppCard>
          <AppCard className="py-3.5 border-l-4 border-l-[#15803D]">
            <span className="block text-xs font-semibold text-[#545851]">Resolved in Period</span>
            <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
              {resolvedCount}
            </span>
          </AppCard>
        </div>

        {/* Assigned Tickets List */}
        <AppCard padded={false}>
          <div className="flex items-center justify-between border-b border-[#D8D4C8] px-5 py-3.5 bg-[#F5F3EC]">
            <h2 className="font-editorial text-base font-bold text-[#0C0D0B]">
              My Assigned Maintenance Tasks
            </h2>
            <Link to="/tickets" className="text-xs font-bold text-[#0C0D0B] hover:underline">
              View Table →
            </Link>
          </div>

          {recentTicketsQuery.isLoading ? (
            <div className="p-6">
              <PageSkeleton />
            </div>
          ) : assignedTickets.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No work orders currently assigned to you"
                description="Assigned maintenance work orders will appear here as plant supervisors dispatch tasks to your queue."
                icon={<Wrench className="h-6 w-6 text-[#FFB000]" aria-hidden="true" />}
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EBE7DD]">
              {assignedTickets.map((ticket) => (
                <Link
                  key={ticket.id}
                  to={`/tickets/${ticket.id}`}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#F5F3EC] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0C0D0B]">
                        {ticket.ticket_number}
                      </span>
                      <span className="text-xs text-[#545851]">
                        {ticket.machine_name} {ticket.machine_location ? `(${ticket.machine_location})` : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#0C0D0B]">
                      {ticket.title || ticket.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={ticket.priority} />
                    <StatusBadge status={ticket.status} />
                    <ChevronRight className="h-4 w-4 text-[#8A8F86]" aria-hidden="true" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </AppCard>
      </div>
    );
  }

  // SUPERVISOR & ADMIN DASHBOARD
  const summary = summaryQuery.data;
  const recentTickets = recentTicketsQuery.data?.results ?? [];
  const awaitingReports = (pendingReportsQuery.data?.results ?? []).filter(
    (r) => r.status === 'draft' || r.status === 'analyzed' || r.status === 'under_review'
  );
  const techList = techniciansQuery.data?.results ?? [];
  const staffList = staffQuery.data ?? [];
  const isAdmin = user?.role === 'admin';

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded border border-[#C5DDD1] bg-[#E9F3EE] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1C5D43]">
              <Building2 className="h-3 w-3" aria-hidden="true" />
              {user?.organization_name || 'Company Workspace'}
            </span>
            <span className="rounded border border-[#D8D4C8] bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0C0D0B]">
              {isAdmin ? 'COMPANY ADMIN DASHBOARD' : 'SUPERVISOR DASHBOARD'}
            </span>
            <span className="font-mono text-xs text-[#545851]">{todayLabel}</span>
          </div>
          <h1 className="mt-1 font-editorial text-2xl font-bold tracking-tight text-[#0C0D0B] sm:text-3xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-xs text-[#545851]">
            {isAdmin
              ? `Full company operations, staff provisioning, and monitoring for ${user?.organization_name || 'your company'}.`
              : `Maintenance fault intake, NLP triage review, and technician coordination for ${user?.organization_name || 'your company'}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <AppButton asChild variant="outline" size="sm">
                <Link to="/staff">
                  <UserCog className="h-3.5 w-3.5 mr-1 text-[#545851]" aria-hidden="true" />
                  Create Staff ({staffList.length})
                </Link>
              </AppButton>
              <AppButton asChild variant="outline" size="sm">
                <Link to="/supervisor-activity">
                  <Shield className="h-3.5 w-3.5 mr-1 text-[#545851]" aria-hidden="true" />
                  Activity Audit
                </Link>
              </AppButton>
              <AppButton asChild variant="outline" size="sm">
                <Link to="/machines">
                  <Cog className="h-3.5 w-3.5 mr-1 text-[#545851]" aria-hidden="true" />
                  Machines
                </Link>
              </AppButton>
              <AppButton asChild variant="outline" size="sm">
                <Link to="/technicians">
                  <Users className="h-3.5 w-3.5 mr-1 text-[#545851]" aria-hidden="true" />
                  Technicians
                </Link>
              </AppButton>
            </>
          )}
          <AppButton asChild variant="primary" size="sm" className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]">
            <Link to="/reports/new">
              <FilePlus2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              New Fault Report
            </Link>
          </AppButton>
        </div>
      </header>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AppCard className="py-3.5 border-l-4 border-l-[#FFB000]">
          <span className="block text-xs font-semibold text-[#545851]">Open Work Orders</span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {summary?.open_tickets ?? 0}
          </span>
          <span className="text-[10px] font-mono text-[#8A8F86]">
            Total Tickets: {summary?.total_tickets ?? 0}
          </span>
        </AppCard>

        <AppCard className="py-3.5 border-l-4 border-l-[#CC8D00]">
          <span className="block text-xs font-semibold text-[#545851]">In Progress Work</span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {summary?.in_progress_tickets ?? 0}
          </span>
          <span className="text-[10px] font-mono text-[#8A8F86]">
            Assigned: {summary?.assigned_tickets ?? 0}
          </span>
        </AppCard>

        <AppCard className="py-3.5 border-l-4 border-l-[#FF4D4D]">
          <span className="block text-xs font-semibold text-[#545851]">Overdue (&gt;48h Backlog)</span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {summary?.overdue_tickets ?? 0}
          </span>
          <span className="text-[10px] font-mono text-[#8A8F86]">
            Pending Reports: {summary?.pending_reports_count ?? awaitingReports.length}
          </span>
        </AppCard>

        <AppCard className="py-3.5 border-l-4 border-l-[#15803D]">
          <span className="block text-xs font-semibold text-[#545851]">Active Technicians</span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {summary?.active_technicians_count ?? techList.length}
          </span>
          <span className="text-[10px] font-mono text-[#8A8F86]">
            Operational Assets: {summary?.operational_machines_count ?? 0}
          </span>
        </AppCard>
      </div>

      {/* Main Grid: Needs Attention + Technician Availability */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column (8 cols): Needs Attention / Recent Work Orders */}
        <div className="space-y-6 lg:col-span-8">
          {/* Awaiting Review Reports Banner */}
          {awaitingReports.length > 0 && (
            <AppCard padded={false} className="border-l-4 border-l-[#FFB000]">
              <div className="flex items-center justify-between border-b border-[#D8D4C8] px-5 py-3.5 bg-[#FFF8EB]">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#FFB000]" />
                  <h2 className="font-editorial text-sm font-bold text-[#0C0D0B]">
                    Fault Reports Requiring Supervisor Review ({awaitingReports.length})
                  </h2>
                </div>
                <Link to="/reports" className="text-xs font-bold text-[#996A00] hover:underline">
                  All Reports →
                </Link>
              </div>
              <div className="divide-y divide-[#EBE7DD]">
                {awaitingReports.slice(0, 3).map((report) => (
                  <Link
                    key={report.id}
                    to={`/reports/new?reportId=${report.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#F5F3EC]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0C0D0B]">
                          Report #{report.id}
                        </span>
                        <span className="text-xs text-[#545851]">{report.machine_name}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#0C0D0B] max-w-md">
                        {report.raw_text || report.description}
                      </p>
                    </div>
                    <AppBadge tone="amber">Review &amp; Convert</AppBadge>
                  </Link>
                ))}
              </div>
            </AppCard>
          )}

          {/* Recent Work Orders Table */}
          <AppCard padded={false}>
            <div className="flex items-center justify-between border-b border-[#D8D4C8] px-5 py-3.5 bg-[#F5F3EC]">
              <h2 className="font-editorial text-base font-bold text-[#0C0D0B]">
                Active Maintenance Work Orders
              </h2>
              <Link to="/tickets" className="text-xs font-bold text-[#0C0D0B] hover:underline">
                View All ({recentTicketsQuery.data?.count ?? recentTickets.length}) →
              </Link>
            </div>

            {recentTickets.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No maintenance tickets found"
                  description="Submit a fault report to initiate an NLP-suggested triage and ticket."
                />
              </div>
            ) : (
              <div className="divide-y divide-[#EBE7DD]">
                {recentTickets.map((ticket) => (
                  <Link
                    key={ticket.id}
                    to={`/tickets/${ticket.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#F5F3EC]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0C0D0B]">
                          {ticket.ticket_number}
                        </span>
                        <span className="text-xs text-[#545851]">{ticket.machine_name}</span>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold text-[#0C0D0B]">
                        {ticket.title || ticket.summary}
                      </p>
                      <p className="text-[11px] text-[#545851]">
                        {ticket.assigned_technician_name
                          ? `Assigned: ${ticket.assigned_technician_name}`
                          : 'Unassigned'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <PriorityBadge priority={ticket.priority} />
                      <StatusBadge status={ticket.status} />
                      <ChevronRight className="h-4 w-4 text-[#8A8F86]" aria-hidden="true" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </AppCard>
        </div>

        {/* Right Column (4 cols): Technician Roster */}
        <div className="space-y-6 lg:col-span-4">
          <AppCard padded={false}>
            <div className="flex items-center justify-between border-b border-[#D8D4C8] px-5 py-3.5 bg-[#F5F3EC]">
              <h2 className="font-editorial text-base font-bold text-[#0C0D0B]">
                Internal Technicians
              </h2>
              {user?.role === 'admin' && (
                <Link to="/technicians" className="text-xs font-bold text-[#0C0D0B] hover:underline">
                  Manage Roster →
                </Link>
              )}
            </div>

            {techList.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No technicians registered"
                  description="Admins can provision technicians in the Technicians directory."
                />
              </div>
            ) : (
              <div className="divide-y divide-[#EBE7DD]">
                {techList.map((tech) => {
                  const displayName = tech.full_name || tech.name || `Technician #${tech.id}`;
                  const skillsDisplay = Array.isArray(tech.skills)
                    ? tech.skills.map((s: any) => (typeof s === 'string' ? s : s.name)).join(', ')
                    : '';
                  return (
                    <div
                      key={tech.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#F5F3EC]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={displayName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#0C0D0B]">
                            {displayName}
                          </p>
                          <p className="truncate text-[10px] text-[#545851]">
                            {skillsDisplay || tech.expertise_description || 'General Maintenance'}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <AvailabilityBadge availability={tech.availability} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </AppCard>
        </div>
      </div>
    </div>
  );
}
