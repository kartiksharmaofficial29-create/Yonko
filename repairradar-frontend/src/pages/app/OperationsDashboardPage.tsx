import * as React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  ChevronDown,
  ClipboardList,
  Download,
  Inbox,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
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
import { TechnicianAvailabilityCard } from '@/components/technicians/TechnicianAvailabilityCard';
import { cn, getInitials } from '@/lib/utils';

const CARD_SHELL =
  'rounded-[12px] border border-[#EEEEEE] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.025)]';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function KpiSparkline({
  variant,
  value,
}: {
  variant: 'open' | 'progress' | 'overdue' | 'techs';
  value: number;
}) {
  const isWarning = variant === 'overdue';
  const stroke = isWarning ? '#D96B54' : '#1D8855';

  const paths: Record<'open' | 'progress' | 'overdue' | 'techs', { d: string; cx: number; cy: number }> = {
    open: { d: 'M4 26 C 14 25, 22 14, 34 18 C 46 22, 54 12, 68 15', cx: 36, cy: 18 },
    progress: { d: 'M4 22 C 16 14, 24 24, 36 17 C 48 10, 56 15, 68 11', cx: 40, cy: 15 },
    overdue: { d: 'M4 12 C 16 21, 24 14, 36 20 C 48 26, 56 21, 68 25', cx: 45, cy: 23 },
    techs: { d: 'M4 26 C 16 24, 22 14, 34 17 C 46 20, 54 10, 68 9', cx: 43, cy: 17 },
  };
  const cfg = paths[variant];

  return (
    <div className="flex shrink-0 flex-col items-end">
      <span
        className={cn(
          'mb-1 inline-flex items-center gap-0.5 rounded-[5px] border border-[#EFEFEF] bg-white px-1.5 py-0.5 text-[10px] font-medium shadow-[0_1px_3px_rgba(0,0,0,0.05)]',
          isWarning ? 'text-[#D96B54]' : 'text-[#1D8855]'
        )}
      >
        {isWarning ? '↘' : '↗'} {value}
      </span>
      <svg width="72" height="32" viewBox="0 0 72 34" fill="none" aria-hidden="true">
        <path d={cfg.d} stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
        <circle cx={cfg.cx} cy={cfg.cy} r="3" fill={stroke} stroke="#FFFFFF" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

interface DistributionItem {
  key: string;
  label: string;
  count: number;
}

function DistributionCard({
  title,
  seeAllTo,
  total,
  subtitleText,
  highlightTop,
  highlightBottom,
  items,
}: {
  title: string;
  seeAllTo: string;
  total: number;
  subtitleText: string;
  highlightTop: string;
  highlightBottom: string;
  items: DistributionItem[];
}) {
  return (
    <section className={cn(CARD_SHELL, 'flex flex-col justify-between p-5')}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-[#1A1A1A]">{title}</h2>
        <Link to={seeAllTo} className="text-xs font-medium text-[#737373] hover:text-[#1A1A1A]">
          See All
        </Link>
      </div>

      {/* Matches Dodolanku "Most Sales in Location": bold metric + curve with pill pins */}
      <div className="my-4 flex items-center justify-between gap-3">
        <div>
          <span className="block text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
            {total}
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#1D8855]">
            <TrendingUp className="h-3 w-3" aria-hidden="true" />
            <span>{subtitleText}</span>
          </span>
        </div>

        <div className="relative h-[58px] w-[144px] shrink-0">
          <svg
            width="144"
            height="58"
            viewBox="0 0 144 58"
            fill="none"
            aria-hidden="true"
            className="h-full w-full"
          >
            <path
              d="M6 46 C 28 46, 36 22, 60 26 C 84 30, 96 42, 138 14"
              stroke="#1D8855"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="54" cy="25" r="3" fill="#1D8855" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="106" cy="34" r="3" fill="#1D8855" stroke="#FFFFFF" strokeWidth="1.5" />
          </svg>
          <span className="absolute left-[22px] top-[2px] rounded-[5px] border border-[#EFEFEF] bg-white px-2 py-0.5 text-[9.5px] font-medium text-[#262626] shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
            {highlightTop}
          </span>
          <span className="absolute bottom-[2px] right-[4px] rounded-[5px] border border-[#EFEFEF] bg-white px-2 py-0.5 text-[9.5px] font-medium text-[#262626] shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
            {highlightBottom}
          </span>
        </div>
      </div>

      {/* 2x3 compact flat count grid matching reference bottom pills */}
      <div className="grid grid-cols-3 gap-2">
        {items.slice(0, 6).map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-1.5 rounded-[7px] bg-[#F7F7F8] px-2.5 py-2 text-[11px]"
          >
            <span className="truncate text-[#8E8E93]">{item.label}</span>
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
                      backgroundColor: pt.count > 0 ? '#F4C13E' : '#E5E7EB',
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
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8F4ED]">
                <div
                  className="h-full rounded-full bg-[#157A4B] transition-[width] duration-300"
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

  const shortDateLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await analyticsService.exportCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'wapol_overview_export.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Analytics overview exported.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExporting(false);
    }
  };

  // TECHNICIAN DASHBOARD (Field App — Exact 2-Column Dodolanku Theme & Structure)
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
      <div className="space-y-5">
        {/* Title & Controls */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#1A1A1A]">Overview</h1>
            <p className="mt-0.5 text-[12.5px] text-[#8E8E93]">
              Assigned plant work orders, daily availability, and progress for{' '}
              {user?.organization_name || 'your company'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTrendDays((prev) => (prev === 7 ? 30 : 7))}
              className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[#EAEAEA] bg-white px-3.5 text-xs font-medium text-[#262626] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
              <span>{todayLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#8E8E93]" aria-hidden="true" />
            </button>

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

        {/* Exact 2-Column Dodolanku Grid */}
        <div className="grid items-start gap-4 lg:grid-cols-12">
          {/* Left 8-col stack */}
          <div className="flex flex-col gap-4 lg:col-span-8">
            {/* 3 KPI Cards Row */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className={cn(CARD_SHELL, 'p-4')}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-[#525252]">
                    My Active Work Orders
                  </span>
                  <span className="text-[11px] font-semibold text-[#1A1A1A]">{shortDateLabel}</span>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <span className="block text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
                      {totalAssignedCount}
                    </span>
                    <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-[#8E8E93]">
                      <TrendingUp className="h-3 w-3 text-[#1D8855]" aria-hidden="true" />
                      <span className="font-medium text-[#1D8855]">
                        Assigned Queue: {assignedOnlyCount}
                      </span>
                    </span>
                  </div>
                  <KpiSparkline variant="open" value={totalAssignedCount} />
                </div>
              </div>

              <div className={cn(CARD_SHELL, 'p-4')}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-[#525252]">
                    Currently In Progress
                  </span>
                  <span className="text-[11px] font-semibold text-[#1A1A1A]">{shortDateLabel}</span>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <span className="block text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
                      {inProgressCount}
                    </span>
                    <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-[#8E8E93]">
                      <TrendingDown className="h-3 w-3 text-[#D96B54]" aria-hidden="true" />
                      <span className="font-medium text-[#D96B54]">
                        Urgent Priority: {criticalCount}
                      </span>
                    </span>
                  </div>
                  <KpiSparkline variant="overdue" value={inProgressCount} />
                </div>
              </div>

              <div className={cn(CARD_SHELL, 'p-4')}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-[#525252]">
                    Resolved in Period
                  </span>
                  <span className="text-[11px] font-semibold text-[#1A1A1A]">{shortDateLabel}</span>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <span className="block text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
                      {resolvedCount}
                    </span>
                    <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-[#8E8E93]">
                      <TrendingUp className="h-3 w-3 text-[#1D8855]" aria-hidden="true" />
                      <span className="font-medium text-[#1D8855]">
                        Completion: {completionPct}%
                      </span>
                    </span>
                  </div>
                  <KpiSparkline variant="techs" value={resolvedCount} />
                </div>
              </div>
            </div>

            {/* Middle Table Card */}
            <section className={cn(CARD_SHELL, 'flex flex-col')}>
              <div className="flex items-center justify-between px-5 py-4">
                <h2 className="text-[14px] font-semibold text-[#1A1A1A]">
                  My Assigned Maintenance Tasks
                </h2>
                <div className="flex items-center gap-3">
                  <Link
                    to="/tickets"
                    className="text-xs font-medium text-[#737373] transition-colors hover:text-[#1A1A1A]"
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
                <div className="px-5 pb-4">
                  <div className="mb-1 grid grid-cols-12 rounded-[8px] bg-[#F7F7F8] px-3 py-2 text-[11px] font-medium text-[#8E8E93]">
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
                        className="grid grid-cols-12 items-center gap-2 px-3 py-3 text-xs transition-colors hover:bg-[#FAFAFB]"
                      >
                        <div className="col-span-5 min-w-0">
                          <span className="block font-mono text-[11px] font-semibold text-[#1A1A1A]">
                            {ticket.ticket_number}
                          </span>
                          <span className="block truncate text-xs text-[#525252]">
                            {ticket.title || ticket.summary}
                          </span>
                        </div>
                        <span className="col-span-3 truncate text-xs text-[#737373]">
                          {ticket.machine_name}
                        </span>
                        <div className="col-span-2">
                          <PriorityBadge priority={ticket.priority} />
                        </div>
                        <div className="col-span-2 flex justify-end">
                          <StatusBadge status={ticket.status} />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Bottom 2-Card Split */}
            <div className="grid gap-4 md:grid-cols-2">
              <DistributionCard
                title="Work Distribution"
                seeAllTo="/tickets"
                total={totalAssignedCount}
                subtitleText={`${completionPct}% period completion`}
                highlightTop={`Active ${assignedOnlyCount + inProgressCount}`}
                highlightBottom={`Done ${resolvedCount}`}
                items={[
                  { key: 'assigned', label: 'Assigned', count: assignedOnlyCount },
                  { key: 'in_progress', label: 'In Prog', count: inProgressCount },
                  { key: 'on_hold', label: 'Hold', count: onHoldCount },
                  { key: 'urgent', label: 'Urgent', count: criticalCount },
                  { key: 'resolved', label: 'Done', count: resolvedCount },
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

          {/* Right 4-col stack */}
          <div className="flex flex-col gap-4 lg:col-span-4">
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

  // ADMIN & SUPERVISOR OVERVIEW DASHBOARD (Exact 2-Column Dodolanku Reference)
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
          <button
            type="button"
            onClick={() => setTrendDays((prev) => (prev === 7 ? 30 : 7))}
            className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[#EAEAEA] bg-white px-3.5 text-xs font-medium text-[#262626] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
            <span>{todayLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#8E8E93]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#EAEAEA] bg-white px-3.5 text-xs font-medium text-[#262626] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB] disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
            <span>{exporting ? 'Exporting...' : 'Export'}</span>
          </button>

          <Link
            to="/analytics"
            aria-label="Dashboard analytics controls"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-white text-[#525252] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFB] hover:text-[#1A1A1A]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Exact 2-Column Dodolanku Grid (8-col main + 4-col sidebar stack) */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Left 8-col stack: 3 KPI Cards + Table Card + Bottom 2-Card Split */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          {/* 3 KPI cards row */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className={cn(CARD_SHELL, 'p-4')}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#525252]">Open Work Orders</span>
                <span className="text-[11px] font-semibold text-[#1A1A1A]">{shortDateLabel}</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <div>
                  <span className="block text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
                    {openTicketsCount}
                  </span>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-[#8E8E93]">
                    <TrendingUp className="h-3 w-3 text-[#1D8855]" aria-hidden="true" />
                    <span className="font-medium text-[#1D8855]">
                      Total Tickets: {totalTicketsCount}
                    </span>
                  </span>
                </div>
                <KpiSparkline variant="open" value={openTicketsCount} />
              </div>
            </div>

            <div className={cn(CARD_SHELL, 'p-4')}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#525252]">In Progress Work</span>
                <span className="text-[11px] font-semibold text-[#1A1A1A]">{shortDateLabel}</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <div>
                  <span className="block text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
                    {inProgressTicketsCount}
                  </span>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-[#8E8E93]">
                    <TrendingUp className="h-3 w-3 text-[#1D8855]" aria-hidden="true" />
                    <span className="font-medium text-[#1D8855]">
                      Assigned: {assignedTicketsCount}
                    </span>
                  </span>
                </div>
                <KpiSparkline variant="progress" value={inProgressTicketsCount} />
              </div>
            </div>

            <div className={cn(CARD_SHELL, 'p-4')}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#525252]">
                  Overdue (&gt;48h Backlog)
                </span>
                <span className="text-[11px] font-semibold text-[#1A1A1A]">{shortDateLabel}</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <div>
                  <span className="block text-[26px] font-bold leading-none text-[#1A1A1A] tabular-nums">
                    {overdueTicketsCount}
                  </span>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-[#8E8E93]">
                    <TrendingDown className="h-3 w-3 text-[#D96B54]" aria-hidden="true" />
                    <span className="font-medium text-[#D96B54]">
                      Pending Reports: {summary?.pending_reports_count ?? 0}
                    </span>
                  </span>
                </div>
                <KpiSparkline variant="overdue" value={overdueTicketsCount} />
              </div>
            </div>
          </div>

          {/* Middle Table Card */}
          <section className={cn(CARD_SHELL, 'flex flex-col')}>
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-[14px] font-semibold text-[#1A1A1A]">
                Active Maintenance Work Orders
              </h2>
              <div className="flex items-center gap-3">
                <Link
                  to="/tickets"
                  className="text-xs font-medium text-[#737373] transition-colors hover:text-[#1A1A1A]"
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
              <div className="px-5 pb-4">
                <div className="mb-1 grid grid-cols-12 rounded-[8px] bg-[#F7F7F8] px-3 py-2 text-[11px] font-medium text-[#8E8E93]">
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
                      className="grid grid-cols-12 items-center gap-2 px-3 py-3 text-xs transition-colors hover:bg-[#FAFAFB]"
                    >
                      <div className="col-span-5 min-w-0">
                        <span className="block font-mono text-[11px] font-semibold text-[#1A1A1A]">
                          {ticket.ticket_number}
                        </span>
                        <span className="block truncate text-xs text-[#525252]">
                          {ticket.title || ticket.summary}
                        </span>
                      </div>
                      <span className="col-span-3 truncate text-xs text-[#737373]">
                        {ticket.machine_name}
                      </span>
                      <span className="col-span-2 truncate text-xs text-[#525252]">
                        {ticket.assigned_technician_name || 'Unassigned'}
                      </span>
                      <div className="col-span-2 flex justify-end">
                        <StatusBadge status={ticket.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Bottom 2-Card Split: Work Order Distribution + Work Order Trend */}
          <div className="grid gap-4 md:grid-cols-2">
            <DistributionCard
              title="Work Order Distribution"
              seeAllTo="/tickets"
              total={totalTicketsCount}
              subtitleText={`Active Queue: ${openTicketsCount + assignedTicketsCount + inProgressTicketsCount}`}
              highlightTop={`Open ${openTicketsCount}`}
              highlightBottom={`In Prog ${inProgressTicketsCount}`}
              items={[
                { key: 'open', label: 'Open', count: openTicketsCount },
                { key: 'assigned', label: 'Assigned', count: assignedTicketsCount },
                { key: 'in_progress', label: 'In Prog', count: inProgressTicketsCount },
                { key: 'on_hold', label: 'Hold', count: onHoldCount },
                { key: 'overdue', label: 'Overdue', count: overdueTicketsCount },
                { key: 'resolved', label: 'Done', count: resolvedTicketsCount },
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

        {/* Right 4-col stack: System Overview + Internal Technicians */}
        <div className="flex flex-col gap-4 lg:col-span-4">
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
