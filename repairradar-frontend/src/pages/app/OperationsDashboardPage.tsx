import * as React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock3,
  Download,
  FileSpreadsheet,
  FileText,
  Inbox,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Users,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  analyticsService,
  dashboardService,
  machinesService,
  techniciansService,
  ticketsService,
} from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import {
  AvailabilityBadge,
  PriorityBadge,
  StatusBadge,
} from '@/components/ui/AppBadge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { TechnicianAvailabilityCard } from '@/components/technicians/TechnicianAvailabilityCard';
import { triggerBlobDownload } from '@/utils/exportReport';
import { cn, getInitials } from '@/lib/utils';

const CARD_SHELL =
  'min-w-0 overflow-hidden rounded-[12px] border border-[#EEEEEE] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.025)]';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function TodayDatePill({ label }: { label: string }) {
  return (
    <div
      data-testid="overview-date-pill"
      className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[#EAEAEA] bg-white px-3.5 text-xs font-medium text-[#262626] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <Calendar className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
      <span className="tabular-nums">{label}</span>
    </div>
  );
}

interface KpiCardProps {
  title: string;
  value: number;
  sublabel: string;
  ratioPct?: number;
  accentColor: string;
  trackColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

function MetricKpiCard({
  title,
  value,
  sublabel,
  ratioPct,
  accentColor,
  trackColor,
  icon: Icon,
}: KpiCardProps) {
  const clampedPct =
    typeof ratioPct === 'number' && Number.isFinite(ratioPct)
      ? Math.max(0, Math.min(100, Math.round(ratioPct)))
      : null;

  return (
    <div className={cn(CARD_SHELL, 'flex flex-col justify-between p-4')}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12.5px] font-medium text-[#525252]">{title}</span>
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-[#F7F7F8] text-[#525252]">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-[28px] font-bold leading-none text-[#1A1A1A] tabular-nums">
          {value}
        </span>
        {clampedPct !== null && (
          <span className="text-[11px] font-medium text-[#737373] tabular-nums">
            {clampedPct}% of queue
          </span>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        <div
          className="h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: trackColor }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${clampedPct !== null ? clampedPct : value > 0 ? 100 : 0}%`,
              backgroundColor: accentColor,
            }}
          />
        </div>
        <p className="truncate text-[11px] text-[#737373]">{sublabel}</p>
      </div>
    </div>
  );
}

interface DistributionItem {
  key: string;
  label: string;
  count: number;
  color?: string;
}

function DistributionCard({
  title,
  seeAllTo,
  total,
  summaryLine,
  items,
}: {
  title: string;
  seeAllTo: string;
  total: number;
  summaryLine: string;
  items: DistributionItem[];
}) {
  const segmentedItems = items.filter((item) => item.color && item.count > 0);

  return (
    <section className={cn(CARD_SHELL, 'flex flex-col justify-between p-5')}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-[#1A1A1A]">{title}</h2>
        <Link to={seeAllTo} className="text-xs font-medium text-[#737373] hover:text-[#1A1A1A]">
          See All
        </Link>
      </div>

      <div className="my-4 space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
            {total}
          </span>
          <span className="text-[11.5px] font-medium text-[#737373]">{summaryLine}</span>
        </div>

        {/* Clean proportional status allocation bar driven strictly by real counts */}
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#F3F3F5]">
          {total > 0 &&
            segmentedItems.map((seg) => (
              <div
                key={seg.key}
                title={`${seg.label}: ${seg.count}`}
                style={{
                  width: `${Math.max(4, Math.round((seg.count / total) * 100))}%`,
                  backgroundColor: seg.color,
                }}
              />
            ))}
        </div>
      </div>

      {/* 2x3 or 3x2 compact flat count grid matching reference bottom pills */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {items.slice(0, 6).map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-1.5 rounded-[7px] bg-[#F7F7F8] px-2.5 py-2 text-[11px]"
          >
            <span className="flex min-w-0 items-center gap-1.5 text-[#737373]">
              {item.color && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
              )}
              <span className="truncate">{item.label}</span>
            </span>
            <span className="font-semibold text-[#1A1A1A] tabular-nums">{item.count}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function WorkOrderTrendCard({
  title = 'Work Order Trend',
  trendDays,
  onChangeDays,
  dailyTrend,
}: {
  title?: string;
  trendDays: 7 | 30;
  onChangeDays: (days: 7 | 30) => void;
  dailyTrend?: Array<{ date: string; count: number }>;
}) {
  const points = React.useMemo(() => {
    if (!dailyTrend || dailyTrend.length === 0) {
      return WEEKDAY_LABELS.map((label) => ({ label, count: 0 }));
    }
    const sliced = dailyTrend.slice(-7);
    return sliced.map((item, idx) => {
      const parsed = new Date(`${item.date}T00:00:00`);
      const label = Number.isNaN(parsed.getTime())
        ? WEEKDAY_LABELS[idx % 7]
        : WEEKDAY_LABELS[parsed.getDay()];
      return { label, count: item.count ?? 0 };
    });
  }, [dailyTrend]);

  const maxCount = Math.max(...points.map((p) => p.count), 0);
  const yMax = maxCount > 0 ? Math.max(4, Math.ceil(maxCount * 1.25)) : 4;
  const peakIndex = points.reduce(
    (best, cur, idx) => (cur.count > points[best].count ? idx : best),
    0
  );

  return (
    <section className={cn(CARD_SHELL, 'flex flex-col justify-between p-5')}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-[#1A1A1A]">{title}</h2>
        <div className="relative">
          <select
            aria-label="Work order trend range"
            value={trendDays}
            onChange={(e) => onChangeDays(Number(e.target.value) === 30 ? 30 : 7)}
            className="cursor-pointer appearance-none rounded-[6px] border border-[#EAEAEA] bg-white py-1 pl-2.5 pr-6 text-[11px] font-medium text-[#525252] focus:border-[#D4D4D4] focus:outline-none"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#8E8E93]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Warm yellow-gold vertical rounded bar chart matching Dodolanku */}
      <div className="mt-4 flex h-[142px] items-end gap-3 pt-4">
        <div className="flex h-[106px] flex-col justify-between pb-5 text-[10px] text-[#A3A3A3] tabular-nums">
          <span>{yMax}</span>
          <span>{Math.round(yMax / 2)}</span>
          <span>0</span>
        </div>

        <div className="grid flex-1 grid-cols-7 items-end gap-2">
          {points.map((pt, idx) => {
            const pctHeight = pt.count > 0 ? Math.max(10, Math.round((pt.count / yMax) * 100)) : 4;
            const showTooltip = maxCount > 0 && idx === peakIndex;
            return (
              <div key={`${pt.label}-${idx}`} className="flex flex-col items-center gap-2">
                <div className="relative flex h-[96px] w-full items-end justify-center">
                  <div className="absolute inset-y-0 w-2.5 rounded-full bg-[#F5F5F7]" />
                  {showTooltip && (
                    <span
                      className="absolute z-10 rounded-[5px] bg-[#212121] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm"
                      style={{ bottom: `calc(${pctHeight}% + 6px)` }}
                    >
                      {pt.count}
                    </span>
                  )}
                  <div
                    className="relative z-[1] w-2.5 rounded-full transition-[height] duration-300"
                    style={{
                      height: `${pctHeight}%`,
                      backgroundColor:
                        pt.count > 0
                          ? idx === peakIndex
                            ? '#0071E3'
                            : '#1D1D1F'
                          : '#E5E7EB',
                    }}
                  />
                </div>
                <span className="text-[10px] font-medium text-[#8E8E93]">{pt.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function OverviewProgressCard({
  title,
  seeAllTo,
  rows,
}: {
  title: string;
  seeAllTo: string;
  rows: Array<{ label: string; count: number }>;
}) {
  const maxRef = Math.max(...rows.map((r) => r.count), 1);

  return (
    <section className={cn(CARD_SHELL, 'flex flex-col justify-between p-5')}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-[#1A1A1A]">{title}</h2>
        <Link to={seeAllTo} className="text-xs font-medium text-[#737373] hover:text-[#1A1A1A]">
          See All
        </Link>
      </div>

      {/* Forest-green bars on pale mint track matching Dodolanku Top Selling Category */}
      <div className="mt-4 space-y-4">
        {rows.map((row) => {
          const width = row.count > 0 ? Math.max(10, Math.round((row.count / maxRef) * 100)) : 0;
          return (
            <div key={row.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#262626]">{row.label}</span>
                <span className="font-semibold text-[#1A1A1A] tabular-nums">{row.count}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF5FC]">
                <div
                  className="h-full rounded-full bg-[#0071E3] transition-[width] duration-300"
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function OperationsDashboardPage() {
  useDocumentTitle('Overview | WAPOL');
  const { user } = useAuth();

  const [trendDays, setTrendDays] = React.useState<7 | 30>(7);
  const [exporting, setExporting] = React.useState(false);

  const isTechnician = user?.role === 'technician';
  const isSupervisorOrAdmin = user?.role === 'supervisor' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    enabled: isSupervisorOrAdmin,
    queryFn: ({ signal }) => dashboardService.getOverview(signal),
  });

  const recentTicketsQuery = useQuery({
    queryKey: ['dashboard', 'recent-tickets', user?.role],
    queryFn: ({ signal }) => ticketsService.list({ page_size: 6, ordering: '-created_at' }, signal),
  });

  const techniciansQuery = useQuery({
    queryKey: ['dashboard', 'technicians'],
    enabled: isSupervisorOrAdmin,
    queryFn: ({ signal }) => techniciansService.list({ page_size: 6 }, signal),
  });

  const analyticsQuery = useQuery({
    queryKey: ['dashboard', 'analytics-overview', trendDays],
    enabled: isSupervisorOrAdmin,
    queryFn: ({ signal }) => analyticsService.getOverview(trendDays, signal),
  });

  const machinesQuery = useQuery({
    queryKey: ['dashboard', 'machines-count'],
    enabled: isSupervisorOrAdmin,
    queryFn: ({ signal }) => machinesService.list({ page: 1 }, signal),
  });

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await analyticsService.exportExcel(trendDays);
      const slug =
        (user?.organization_name || 'wapol')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || 'wapol';
      triggerBlobDownload(
        blob,
        `${slug}_operations_report_${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      toast.success('Formatted Excel report (.xlsx) downloaded.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExporting(false);
    }
  };

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await analyticsService.exportCsv(trendDays);
      const slug =
        (user?.organization_name || 'wapol')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || 'wapol';
      triggerBlobDownload(
        blob,
        `${slug}_operations_report_${new Date().toISOString().slice(0, 10)}.csv`
      );
      toast.success('CSV operations report downloaded.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPrintableReport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await analyticsService.exportPdf(trendDays);
      const slug =
        (user?.organization_name || 'wapol')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || 'wapol';
      triggerBlobDownload(
        blob,
        `${slug}_operations_report_${new Date().toISOString().slice(0, 10)}.pdf`
      );
      toast.success('PDF operations report downloaded.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExporting(false);
    }
  };

  // TECHNICIAN DASHBOARD (Field App: Clean 2-Column Dodolanku Theme)
  if (isTechnician) {
    const assignedTickets = recentTicketsQuery.data?.results ?? [];
    const totalAssignedCount = recentTicketsQuery.data?.count ?? assignedTickets.length;
    const assignedOnlyCount = assignedTickets.filter((t) => t.status === 'assigned').length;
    const inProgressCount = assignedTickets.filter((t) => t.status === 'in_progress').length;
    const onHoldCount = assignedTickets.filter((t) => t.status === 'on_hold').length;
    const resolvedCount = assignedTickets.filter(
      (t) => t.status === 'resolved' || t.status === 'closed'
    ).length;
    const criticalCount = assignedTickets.filter(
      (t) => t.priority === 'critical' || t.priority === 'high' || t.priority === 'urgent'
    ).length;
    const completionPct =
      totalAssignedCount > 0 ? Math.round((resolvedCount / totalAssignedCount) * 100) : 0;

    const now = new Date();
    const techTrendBuckets = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(now);
      d.setDate(now.getDate() - (6 - idx));
      const iso = d.toISOString().slice(0, 10);
      const count = assignedTickets.filter((t) => t.created_at?.slice(0, 10) === iso).length;
      return { date: iso, count };
    });

    return (
      <div className="w-full min-w-0 space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#1A1A1A]">Overview</h1>
            <p className="mt-0.5 text-[12.5px] text-[#8E8E93]">
              Assigned plant work orders, daily availability, and progress for{' '}
              {user?.organization_name || 'your company'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <TodayDatePill label={todayLabel} />

            <Link
              to="/knowledge-base"
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#EAEAEA] bg-white px-3.5 text-xs font-medium text-[#262626] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB]"
            >
              <Wrench className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
              <span>Safety Ref</span>
            </Link>

            <Link
              to="/profile"
              aria-label="Profile & Availability Settings"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-white text-[#525252] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB] hover:text-[#1A1A1A]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-8">
            <div className="grid gap-4 sm:grid-cols-3">
              <MetricKpiCard
                title="My Active Work Orders"
                value={totalAssignedCount}
                sublabel={`Assigned Queue: ${assignedOnlyCount}`}
                ratioPct={
                  totalAssignedCount > 0 ? (assignedOnlyCount / totalAssignedCount) * 100 : 0
                }
                accentColor="#212121"
                trackColor="#F1F2F4"
                icon={ClipboardList}
              />

              <MetricKpiCard
                title="Currently In Progress"
                value={inProgressCount}
                sublabel={`High / Urgent Priority: ${criticalCount}`}
                ratioPct={
                  totalAssignedCount > 0 ? (inProgressCount / totalAssignedCount) * 100 : 0
                }
                accentColor="#0071E3"
                trackColor="#EEF5FC"
                icon={Clock3}
              />

              <MetricKpiCard
                title="Resolved in Period"
                value={resolvedCount}
                sublabel={`Period Completion: ${completionPct}%`}
                ratioPct={completionPct}
                accentColor="#0F766E"
                trackColor="#E6F4F1"
                icon={CheckCircle2}
              />
            </div>

            <section className={cn(CARD_SHELL, 'flex flex-col')}>
              <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4">
                <h2 className="min-w-0 text-[14px] font-semibold text-[#1A1A1A]">
                  My Assigned Maintenance Tasks
                </h2>
                <div className="flex shrink-0 items-center gap-3">
                  <Link
                    to="/tickets"
                    className="whitespace-nowrap text-xs font-medium text-[#737373] transition-colors hover:text-[#1A1A1A]"
                  >
                    View All ({totalAssignedCount})
                  </Link>
                  <button
                    type="button"
                    aria-label="Refresh assigned tasks"
                    onClick={() => recentTicketsQuery.refetch()}
                    className="text-[#525252] transition-colors hover:text-[#1A1A1A]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {recentTicketsQuery.isLoading ? (
                <div className="p-6">
                  <PageSkeleton />
                </div>
              ) : assignedTickets.length === 0 ? (
                <div className="px-5 pb-6">
                  <div className="mb-4 grid grid-cols-4 rounded-[8px] bg-[#F7F7F8] px-4 py-2.5 text-[11px] font-medium text-[#8E8E93]">
                    <span>Work Order</span>
                    <span>Machine</span>
                    <span>Priority</span>
                    <span className="text-right">Status</span>
                  </div>
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#737373]">
                      <Inbox className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-[#1A1A1A]">
                      No work orders currently assigned to you
                    </h3>
                    <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#8E8E93]">
                      Assigned maintenance work orders will appear here as supervisors dispatch tasks.
                    </p>
                    <Link
                      to="/tickets"
                      className="mt-4 inline-flex items-center gap-1.5 rounded-[8px] bg-[#212121] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#363636]"
                    >
                      <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View Full Queue</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="px-4 sm:px-5 pb-4">
                  <div className="mb-1 hidden sm:grid grid-cols-12 rounded-[8px] bg-[#F7F7F8] px-3 py-2 text-[11px] font-medium text-[#8E8E93]">
                    <span className="col-span-5">Work Order</span>
                    <span className="col-span-3">Machine</span>
                    <span className="col-span-2">Priority</span>
                    <span className="col-span-2 text-right">Status</span>
                  </div>
                  <div className="divide-y divide-[#F3F3F5]">
                    {assignedTickets.map((ticket) => (
                      <Link
                        key={ticket.id}
                        to={`/tickets/${ticket.id}`}
                        className="flex flex-col gap-2 py-3 text-xs transition-colors hover:bg-[#FAFAFB] sm:grid sm:grid-cols-12 sm:items-center sm:px-3"
                      >
                        <div className="min-w-0 sm:col-span-5">
                          <span className="block font-mono text-[11px] font-semibold text-[#1A1A1A]">
                            {ticket.ticket_number}
                          </span>
                          <span className="block truncate text-xs text-[#525252]">
                            {ticket.title || ticket.summary}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 sm:contents">
                          <span className="truncate text-xs text-[#737373] sm:col-span-3">
                            {ticket.machine_name}
                          </span>
                          <div className="flex items-center gap-2 sm:contents">
                            <div className="sm:col-span-2">
                              <PriorityBadge priority={ticket.priority} />
                            </div>
                            <div className="flex sm:col-span-2 sm:justify-end">
                              <StatusBadge status={ticket.status} />
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <div className="grid gap-4 md:grid-cols-2">
              <DistributionCard
                title="Work Distribution"
                seeAllTo="/tickets"
                total={totalAssignedCount}
                summaryLine={`${completionPct}% resolved`}
                items={[
                  { key: 'assigned', label: 'Assigned', count: assignedOnlyCount, color: '#1D1D1F' },
                  { key: 'in_progress', label: 'In Prog', count: inProgressCount, color: '#0071E3' },
                  { key: 'on_hold', label: 'Hold', count: onHoldCount, color: '#64748B' },
                  { key: 'urgent', label: 'Urgent', count: criticalCount },
                  { key: 'resolved', label: 'Done', count: resolvedCount, color: '#0F766E' },
                  { key: 'total', label: 'Total', count: totalAssignedCount },
                ]}
              />

              <WorkOrderTrendCard
                title="Work Queue Trend"
                trendDays={trendDays}
                onChangeDays={setTrendDays}
                dailyTrend={techTrendBuckets}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
            <OverviewProgressCard
              title="Workload Overview"
              seeAllTo="/tickets"
              rows={[
                { label: 'Assigned Queue', count: assignedOnlyCount },
                { label: 'Active In Progress', count: inProgressCount },
                { label: 'Resolved Tasks', count: resolvedCount },
              ]}
            />

            <TechnicianAvailabilityCard layout="vertical" />
          </div>
        </div>
      </div>
    );
  }

  // ADMIN & SUPERVISOR OVERVIEW DASHBOARD (Clean 2-Column Dodolanku Reference)
  const summary = summaryQuery.data;
  const recentTickets = recentTicketsQuery.data?.results ?? [];
  const totalTicketsCount = summary?.total_tickets ?? recentTicketsQuery.data?.count ?? 0;
  const openTicketsCount = summary?.open_tickets ?? 0;
  const assignedTicketsCount = summary?.assigned_tickets ?? 0;
  const inProgressTicketsCount = summary?.in_progress_tickets ?? 0;
  const resolvedTicketsCount = summary?.resolved_tickets ?? 0;
  const overdueTicketsCount = summary?.overdue_tickets ?? 0;
  const techList = techniciansQuery.data?.results ?? [];
  const machinesCount =
    machinesQuery.data?.count ?? summary?.operational_machines_count ?? 0;
  const statusMap = analyticsQuery.data?.tickets_by_status ?? {};
  const onHoldCount = Number(statusMap.on_hold ?? 0);
  const activeQueueCount = openTicketsCount + assignedTicketsCount + inProgressTicketsCount;

  return (
    <div className="space-y-5">
      {/* Main page title row */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#1A1A1A]">Overview</h1>
          <p className="mt-0.5 text-[12.5px] text-[#8E8E93]">
            {isAdmin
              ? `Full company operations, staff provisioning, and monitoring for ${user?.organization_name || 'your company'}.`
              : `Maintenance fault intake, triage review, and dispatch coordination for ${user?.organization_name || 'your company'}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TodayDatePill label={todayLabel} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={exporting}
                aria-label="Export report"
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#EAEAEA] bg-white px-3.5 text-xs font-medium text-[#262626] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
                <span>{exporting ? 'Exporting...' : 'Export'}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8E8E93]" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onSelect={handleExportPrintableReport}>
                <FileText className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
                <span>Download PDF Report</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleExportExcel}>
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>Download Excel (.xlsx)</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleExportCsv}>
                <Download className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
                <span>Download CSV Report</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Link
            to="/analytics"
            aria-label="Dashboard analytics controls"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-white text-[#525252] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB] hover:text-[#1A1A1A]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Exact 2-Column Dodolanku Grid */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          {/* 3 Clean Industry-Grade KPI Cards */}
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
            <MetricKpiCard
              title="Open Work Orders"
              value={openTicketsCount}
              sublabel={`Total Tickets: ${totalTicketsCount}`}
              ratioPct={totalTicketsCount > 0 ? (openTicketsCount / totalTicketsCount) * 100 : 0}
              accentColor="#0071E3"
              trackColor="#EEF5FC"
              icon={ClipboardList}
            />

            <MetricKpiCard
              title="In Progress Work"
              value={inProgressTicketsCount}
              sublabel={`Assigned Queue: ${assignedTicketsCount}`}
              ratioPct={
                totalTicketsCount > 0 ? (inProgressTicketsCount / totalTicketsCount) * 100 : 0
              }
              accentColor="#1D1D1F"
              trackColor="#F1F5F9"
              icon={Clock3}
            />

            <MetricKpiCard
              title="Overdue (>48h Backlog)"
              value={overdueTicketsCount}
              sublabel={`Pending Reports: ${summary?.pending_reports_count ?? 0}`}
              ratioPct={
                totalTicketsCount > 0 ? (overdueTicketsCount / totalTicketsCount) * 100 : 0
              }
              accentColor={overdueTicketsCount > 0 ? '#B91C1C' : '#64748B'}
              trackColor={overdueTicketsCount > 0 ? '#FEF2F2' : '#F1F5F9'}
              icon={AlertCircle}
            />
          </div>

          {/* Middle Table Card */}
          <section className={cn(CARD_SHELL, 'flex flex-col')}>
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4">
              <h2 className="min-w-0 text-[14px] font-semibold text-[#1A1A1A]">
                Active Maintenance Work Orders
              </h2>
              <div className="flex shrink-0 items-center gap-3">
                <Link
                  to="/tickets"
                  className="whitespace-nowrap text-xs font-medium text-[#737373] transition-colors hover:text-[#1A1A1A]"
                >
                  View All ({recentTicketsQuery.data?.count ?? recentTickets.length})
                </Link>
                <button
                  type="button"
                  aria-label="Refresh work orders"
                  onClick={() => recentTicketsQuery.refetch()}
                  className="text-[#525252] transition-colors hover:text-[#1A1A1A]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {recentTickets.length === 0 ? (
              <div className="px-5 pb-6">
                <div className="mb-4 grid grid-cols-4 rounded-[8px] bg-[#F7F7F8] px-4 py-2.5 text-[11px] font-medium text-[#8E8E93]">
                  <span>Work Order</span>
                  <span>Machine</span>
                  <span>Assigned</span>
                  <span className="text-right">Status</span>
                </div>
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#737373]">
                    <Inbox className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#1A1A1A]">
                    No maintenance tickets found
                  </h3>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#8E8E93]">
                    Submit a fault report to create a triage review and dispatch a work order.
                  </p>
                  <Link
                    to="/reports/new"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-[8px] bg-[#212121] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#363636]"
                  >
                    <span>New Fault Report</span>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="px-4 sm:px-5 pb-4">
                <div className="mb-1 hidden sm:grid grid-cols-12 rounded-[8px] bg-[#F7F7F8] px-3 py-2 text-[11px] font-medium text-[#8E8E93]">
                  <span className="col-span-5">Work Order</span>
                  <span className="col-span-3">Machine</span>
                  <span className="col-span-2">Assignee</span>
                  <span className="col-span-2 text-right">Status</span>
                </div>
                <div className="divide-y divide-[#F3F3F5]">
                  {recentTickets.map((ticket) => (
                    <Link
                      key={ticket.id}
                      to={`/tickets/${ticket.id}`}
                      className="flex flex-col gap-2 py-3 text-xs transition-colors hover:bg-[#FAFAFB] sm:grid sm:grid-cols-12 sm:items-center sm:px-3"
                    >
                      <div className="min-w-0 sm:col-span-5">
                        <span className="block font-mono text-[11px] font-semibold text-[#1A1A1A]">
                          {ticket.ticket_number}
                        </span>
                        <span className="block truncate text-xs text-[#525252]">
                          {ticket.title || ticket.summary}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 sm:contents">
                        <span className="truncate text-xs text-[#737373] sm:col-span-3">
                          {ticket.machine_name}
                        </span>
                        <div className="flex items-center gap-2 sm:contents">
                          <span className="truncate text-xs text-[#525252] sm:col-span-2">
                            {ticket.assigned_technician_name || 'Unassigned'}
                          </span>
                          <div className="flex sm:col-span-2 sm:justify-end">
                            <StatusBadge status={ticket.status} />
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Bottom 2-Card Split */}
          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
            <DistributionCard
              title="Work Order Distribution"
              seeAllTo="/tickets"
              total={totalTicketsCount}
              summaryLine={`Active Queue: ${activeQueueCount}`}
              items={[
                { key: 'open', label: 'Open', count: openTicketsCount, color: '#0071E3' },
                { key: 'assigned', label: 'Assigned', count: assignedTicketsCount, color: '#1D1D1F' },
                { key: 'in_progress', label: 'In Prog', count: inProgressTicketsCount, color: '#475569' },
                { key: 'on_hold', label: 'Hold', count: onHoldCount },
                { key: 'overdue', label: 'Overdue', count: overdueTicketsCount, color: '#B91C1C' },
                { key: 'resolved', label: 'Done', count: resolvedTicketsCount, color: '#0F766E' },
              ]}
            />

            <WorkOrderTrendCard
              title="Work Order Trend"
              trendDays={trendDays}
              onChangeDays={setTrendDays}
              dailyTrend={analyticsQuery.data?.tickets_trend_daily}
            />
          </div>
        </div>

        {/* Right 4-col stack */}
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
          <OverviewProgressCard
            title="System Overview"
            seeAllTo="/machines"
            rows={[
              { label: 'Operational Machines', count: machinesCount },
              { label: 'Active Technicians', count: summary?.active_technicians_count ?? 0 },
              { label: 'Total Tickets', count: totalTicketsCount },
            ]}
          />

          <section className={cn(CARD_SHELL, 'flex flex-col')}>
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-[14px] font-semibold text-[#1A1A1A]">Internal Technicians</h2>
              <Link
                to={isAdmin ? '/technicians' : '/tickets'}
                className="text-xs font-medium text-[#737373] transition-colors hover:text-[#1A1A1A]"
              >
                {isAdmin ? 'Manage Roster' : 'View Queue'}
              </Link>
            </div>

            {techList.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 pb-7 pt-3 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#737373]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[#1A1A1A]">
                  No technicians registered
                </h3>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#8E8E93]">
                  Admins can provision technicians in the Technicians directory.
                </p>
                {isAdmin && (
                  <Link
                    to="/technicians"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-[8px] border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-medium text-[#1A1A1A] transition-colors hover:bg-[#F7F7F8]"
                  >
                    <span>Add Technician</span>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#F3F3F5] px-5 pb-3">
                {techList.map((tech) => {
                  const displayName = tech.full_name || tech.name || `Technician #${tech.id}`;
                  const skillsDisplay = Array.isArray(tech.skills)
                    ? tech.skills.map((s: any) => (typeof s === 'string' ? s : s.name)).join(', ')
                    : '';
                  return (
                    <div
                      key={tech.id}
                      className="flex items-center justify-between gap-3 py-3 transition-colors"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#F5F5F7] text-[11px] font-semibold text-[#262626]">
                          {getInitials(displayName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#1A1A1A]">
                            {displayName}
                          </p>
                          <p className="truncate text-[11px] text-[#8E8E93]">
                            {tech.status_note ||
                              skillsDisplay ||
                              tech.expertise_description ||
                              'General Maintenance'}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0">
                        <AvailabilityBadge availability={tech.availability} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
