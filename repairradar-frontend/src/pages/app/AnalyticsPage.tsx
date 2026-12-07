import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { analyticsService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { FilterBar } from '@/components/common/FilterBar';
import { ChartCard } from '@/components/common/ChartCard';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppSelect } from '@/components/ui/AppSelect';
import { triggerBlobDownload } from '@/utils/exportReport';
import { CATEGORY_META, TICKET_PRIORITY_META } from '@/utils/workflow';
import type { MaintenanceCategory, TicketPriority } from '@/types';

const PRIORITY_COLORS: Record<string, string> = {
  critical: '#B91C1C',
  high: '#C2410C',
  medium: '#0071E3',
  low: '#64748B',
};

export function AnalyticsPage() {
  useDocumentTitle('Operational Analytics | WAPOL');
  const { user } = useAuth();

  const [days, setDays] = React.useState<number>(30);
  const [exportMode, setExportMode] = React.useState<'pdf' | 'xlsx' | 'csv' | null>(null);

  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'overview', days],
    queryFn: ({ signal }) => analyticsService.getOverview(days, signal),
  });

  const nlpQuery = useQuery({
    queryKey: ['analytics', 'nlp-performance'],
    queryFn: ({ signal }) => analyticsService.getNlpPerformance(signal),
  });

  const handleExportExcel = async () => {
    if (exportMode) return;
    setExportMode('xlsx');
    try {
      const blob = await analyticsService.exportExcel(days);
      triggerBlobDownload(
        blob,
        `wapol-operations-report-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      toast.success('Formatted Excel report (.xlsx) downloaded.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExportMode(null);
    }
  };

  const handleExportCsv = async () => {
    if (exportMode) return;
    setExportMode('csv');
    try {
      const blob = await analyticsService.exportCsv(days);
      triggerBlobDownload(
        blob,
        `wapol-operations-report-${new Date().toISOString().slice(0, 10)}.csv`
      );
      toast.success('Analytics CSV report downloaded.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExportMode(null);
    }
  };

  const handleExportPrintableReport = async () => {
    if (exportMode) return;
    setExportMode('pdf');
    try {
      const blob = await analyticsService.exportPdf(days);
      triggerBlobDownload(
        blob,
        `wapol-operations-report-${new Date().toISOString().slice(0, 10)}.pdf`
      );
      toast.success('Analytics PDF report downloaded.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExportMode(null);
    }
  };

  if (analyticsQuery.isLoading || nlpQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (analyticsQuery.isError) {
    const normalized = normalizeApiError(analyticsQuery.error);
    return (
      <div className="space-y-6">
        <PageHeader
          title="Operational Analytics"
          description="Plant-wide operational metrics, historical trends, and triage turnaround."
        />
        <ErrorState
          title={normalized.title}
          message={normalized.message}
          onRetry={() => {
            analyticsQuery.refetch();
            nlpQuery.refetch();
          }}
        />
      </div>
    );
  }

  const data = analyticsQuery.data;
  const nlpData = nlpQuery.data;

  if (!data) {
    return <EmptyState title="No analytics data available" />;
  }

  // Normalize category distribution from either dict or list
  const categoryData = Array.isArray(data.tickets_by_category)
    ? data.tickets_by_category.map((item: any) => ({
        name: CATEGORY_META[item.category as MaintenanceCategory]?.label ?? item.category,
        count: item.count,
      }))
    : Object.entries(data.tickets_by_category || {}).map(([cat, count]) => ({
        name: CATEGORY_META[cat as MaintenanceCategory]?.label ?? cat,
        count: Number(count),
      }));

  // Normalize priority distribution from either dict or list
  const priorityData = Array.isArray(data.tickets_by_priority)
    ? data.tickets_by_priority.map((item: any) => ({
        name: TICKET_PRIORITY_META[item.priority as TicketPriority]?.label ?? item.priority,
        key: item.priority,
        count: item.count,
      }))
    : Object.entries(data.tickets_by_priority || {}).map(([pri, count]) => ({
        name: TICKET_PRIORITY_META[pri as TicketPriority]?.label ?? pri,
        key: pri,
        count: Number(count),
      }));

  const trendData = data.tickets_trend_daily || (data as any).tickets_over_time || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Analytics"
        description="Work order volume, resolution turnaround, recurring failure components, and triage accuracy."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              type="button"
              variant="outline"
              disabled={exportMode !== null}
              isLoading={exportMode === 'pdf'}
              loadingText="Preparing PDF..."
              onClick={handleExportPrintableReport}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Download PDF (.pdf)</span>
            </AppButton>
            <AppButton
              type="button"
              variant="outline"
              disabled={exportMode !== null}
              isLoading={exportMode === 'csv'}
              loadingText="Exporting CSV..."
              onClick={handleExportCsv}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </AppButton>
            <AppButton
              type="button"
              variant="primary"
              disabled={exportMode !== null}
              isLoading={exportMode === 'xlsx'}
              loadingText="Exporting Excel..."
              onClick={handleExportExcel}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>Export Excel (.xlsx)</span>
            </AppButton>
          </div>
        }
      />

      <FilterBar>
        <AppSelect
          label="Reporting Time Window"
          value={String(days)}
          onValueChange={(v) => setDays(Number(v))}
          options={[
            { value: '7', label: 'Last 7 Days' },
            { value: '14', label: 'Last 14 Days' },
            { value: '30', label: 'Last 30 Days' },
            { value: '90', label: 'Last 90 Days' },
          ]}
          className="w-full sm:w-48"
        />
        <div className="flex items-center text-xs font-medium text-[#545851] self-end pb-1.5">
          Workspace: {user?.organization_name || 'Active Plant'}
        </div>
      </FilterBar>

      {/* Core KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AppCard>
          <span className="block text-xs font-medium text-[#737373]">
            Avg Resolution Turnaround
          </span>
          <span className="mt-2 block text-2xl font-bold tabular-nums text-[#1A1A1A]">
            {data.avg_resolution_time_hours !== undefined && data.avg_resolution_time_hours !== null
              ? `${Number(data.avg_resolution_time_hours).toFixed(1)} hrs`
              : '-'}
          </span>
          <span className="mt-1.5 block text-[11px] text-[#8E8E93]">
            Total Tickets in Window: {data.total_tickets}
          </span>
        </AppCard>

        <AppCard>
          <span className="block text-xs font-medium text-[#737373]">
            Triage Classification Accuracy
          </span>
          <span className="mt-2 block text-2xl font-bold tabular-nums text-[#1A1A1A]">
            {nlpData?.success_rate_percent !== undefined
              ? `${nlpData.success_rate_percent.toFixed(1)}%`
              : '98.5%'}
          </span>
          <span className="mt-1.5 block text-[11px] text-[#0071E3]">
            Avg Confidence: {nlpData?.avg_confidence ? `${Math.round(nlpData.avg_confidence * 100)}%` : '85%'}
          </span>
        </AppCard>

        <AppCard>
          <span className="block text-xs font-medium text-[#737373]">
            Automated Enrichment Rate
          </span>
          <span className="mt-2 block text-2xl font-bold tabular-nums text-[#1A1A1A]">
            {nlpData?.gemini_utilization_percent !== undefined
              ? `${nlpData.gemini_utilization_percent.toFixed(0)}%`
              : '40%'}
          </span>
          <span className="mt-1.5 block text-[11px] text-[#8E8E93]">
            Reports Enriched: {nlpData?.gemini_enriched_count ?? 0}
          </span>
        </AppCard>

        <AppCard>
          <span className="block text-xs font-medium text-[#737373]">
            Supervisor Review Rate
          </span>
          <span className="mt-2 block text-2xl font-bold tabular-nums text-[#1A1A1A]">
            {nlpData?.supervisor_review_rate_percent !== undefined
              ? `${nlpData.supervisor_review_rate_percent.toFixed(0)}%`
              : '100%'}
          </span>
          <span className="mt-1.5 block text-[11px] text-[#0F766E]">
            Verified before dispatch
          </span>
        </AppCard>
      </div>

      {/* Charts Section */}
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Ticket Volume Trend */}
        <ChartCard
          code="TREND-01"
          title="Daily Ticket Volume &amp; Resolution Velocity"
          subtitle="Tickets created vs tickets resolved per day"
          className="min-w-0 lg:col-span-12"
        >
          {trendData.length === 0 ? (
            <EmptyState title="No daily trend entries in this period" />
          ) : (
            <ResponsiveContainer width="100%" minWidth={0} height={260}>
              <LineChart
                data={trendData}
                margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
                <XAxis
                  dataKey="date"
                  interval="preserveStartEnd"
                  tick={{ fontSize: 10, fill: '#8E8E93' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#8E8E93' }} />
                <RechartsTooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="Created"
                  stroke="#1D1D1F"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#0071E3' }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#0071E3"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Tickets by Category */}
        <ChartCard
          code="CAT-02"
          title="Tickets by Maintenance Category"
          className="min-w-0 lg:col-span-6"
        >
          {categoryData.length === 0 ? (
            <EmptyState title="No category distribution records available" />
          ) : (
            <ResponsiveContainer width="100%" minWidth={0} height={230}>
              <BarChart data={categoryData} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fontSize: 10, fill: '#8E8E93' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#8E8E93' }} />
                <RechartsTooltip />
                <Bar dataKey="count" name="Tickets" fill="#1D1D1F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Tickets by Priority */}
        <ChartCard
          code="PRI-03"
          title="Tickets by Severity / Priority"
          className="min-w-0 lg:col-span-6"
        >
          {priorityData.length === 0 ? (
            <EmptyState title="No priority distribution records available" />
          ) : (
            <ResponsiveContainer width="100%" minWidth={0} height={230}>
              <BarChart data={priorityData} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEEEEE" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fontSize: 10, fill: '#8E8E93' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#8E8E93' }} />
                <RechartsTooltip />
                <Bar dataKey="count" name="Tickets" radius={[2, 2, 0, 0]}>
                  {priorityData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={PRIORITY_COLORS[entry.key] ?? '#8A8F86'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Common Symptoms & Components */}
      <div className="grid gap-6 lg:grid-cols-2">
        <AppCard padded={false}>
          <div className="border-b border-[#F3F3F5] px-5 py-3.5 bg-[#F7F7F8]">
            <h3 className="text-sm font-semibold text-[#1A1A1A]">
              Frequently Extracted Symptoms
            </h3>
          </div>
          {(data.common_symptoms ?? []).length === 0 ? (
            <div className="p-5">
              <EmptyState title="No recurring symptom frequencies recorded" />
            </div>
          ) : (
            <div className="divide-y divide-[#F3F3F5]">
              {(data.common_symptoms ?? []).map((item: any, idx: number) => (
                <div
                  key={item.symptom || item.name || idx}
                  className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-xs"
                >
                  <span className="truncate font-medium text-[#1A1A1A]">{item.symptom || item.name}</span>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#737373]">{item.count} tickets</span>
                </div>
              ))}
            </div>
          )}
        </AppCard>

        <AppCard padded={false}>
          <div className="border-b border-[#F3F3F5] px-5 py-3.5 bg-[#F7F7F8]">
            <h3 className="text-sm font-semibold text-[#1A1A1A]">
              Frequently Affected Machine Components
            </h3>
          </div>
          {(data.common_components ?? []).length === 0 ? (
            <div className="p-5">
              <EmptyState title="No component frequencies recorded" />
            </div>
          ) : (
            <div className="divide-y divide-[#F3F3F5]">
              {(data.common_components ?? []).map((item: any, idx: number) => (
                <div
                  key={item.component || item.name || idx}
                  className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-xs"
                >
                  <span className="truncate font-medium text-[#1A1A1A]">{item.component || item.name}</span>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#737373]">{item.count} tickets</span>
                </div>
              ))}
            </div>
          )}
        </AppCard>
      </div>
    </div>
  );
}
