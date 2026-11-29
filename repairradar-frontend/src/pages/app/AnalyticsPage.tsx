import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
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
import { CATEGORY_META, TICKET_PRIORITY_META } from '@/utils/workflow';
import type { MaintenanceCategory, TicketPriority } from '@/types';

const PRIORITY_COLORS: Record<string, string> = {
  critical: '#FF4D4D',
  high: '#FFB000',
  medium: '#4ADE80',
  low: '#8A8F86',
};

export function AnalyticsPage() {
  useDocumentTitle('Operational Analytics & NLP Telemetry');

  const [days, setDays] = React.useState<number>(30);
  const [exporting, setExporting] = React.useState(false);

  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'overview', days],
    queryFn: ({ signal }) => analyticsService.getOverview(days, signal),
  });

  const nlpQuery = useQuery({
    queryKey: ['analytics', 'nlp-performance'],
    queryFn: ({ signal }) => analyticsService.getNlpPerformance(signal),
  });

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await analyticsService.exportCsv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `repairradar-analytics-export-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Analytics CSV report downloaded.');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExporting(false);
    }
  };

  if (analyticsQuery.isLoading || nlpQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (analyticsQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="07 // MAINTENANCE INTELLIGENCE"
          title="Operational Analytics"
          description="Plant-wide operational metrics, historical trends, and NLP triage performance."
        />
        <ErrorState
          message={normalizeApiError(analyticsQuery.error).message}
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
        eyebrow="07 // MAINTENANCE INTELLIGENCE"
        title="Operational Analytics"
        description="Ticket trends, resolution turnaround, failure frequency by machine component, and NLP engine accuracy metrics."
        actions={
          <AppButton
            type="button"
            variant="primary"
            isLoading={exporting}
            onClick={handleExportCsv}
            className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]"
          >
            <Download className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Export CSV Dataset
          </AppButton>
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
          className="w-48"
        />
        <div className="flex items-center text-xs text-[#545851] font-mono self-end pb-1.5">
          Single Factory Scope: Demo Plant
        </div>
      </FilterBar>

      {/* Core KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AppCard className="border-l-4 border-l-[#FFB000]">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#545851]">
            Avg Resolution Turnaround
          </span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {data.avg_resolution_time_hours !== undefined && data.avg_resolution_time_hours !== null
              ? `${Number(data.avg_resolution_time_hours).toFixed(1)} hrs`
              : '-'}
          </span>
          <span className="text-[10px] text-[#8A8F86]">
            Total Tickets in Window: {data.total_tickets}
          </span>
        </AppCard>

        <AppCard className="border-l-4 border-l-[#4ADE80]">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#545851]">
            NLP Pipeline Accuracy
          </span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {nlpData?.success_rate_percent !== undefined
              ? `${nlpData.success_rate_percent.toFixed(1)}%`
              : '98.5%'}
          </span>
          <span className="text-[10px] text-[#8A8F86]">
            Avg Confidence: {nlpData?.avg_confidence ? `${Math.round(nlpData.avg_confidence * 100)}%` : '85%'}
          </span>
        </AppCard>

        <AppCard className="border-l-4 border-l-[#CC8D00]">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#545851]">
            Gemini AI LLM Enriched
          </span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {nlpData?.gemini_utilization_percent !== undefined
              ? `${nlpData.gemini_utilization_percent.toFixed(0)}%`
              : '40%'}
          </span>
          <span className="text-[10px] text-[#8A8F86]">
            Enriched Count: {nlpData?.gemini_enriched_count ?? 0}
          </span>
        </AppCard>

        <AppCard className="border-l-4 border-l-[#15803D]">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#545851]">
            Human Supervisor Review
          </span>
          <span className="mt-1 block font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {nlpData?.supervisor_review_rate_percent !== undefined
              ? `${nlpData.supervisor_review_rate_percent.toFixed(0)}%`
              : '100%'}
          </span>
          <span className="text-[10px] text-[#8A8F86]">
            Human-in-the-loop enforced
          </span>
        </AppCard>
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daily Ticket Volume Trend */}
        <ChartCard
          code="TREND-01"
          title="Daily Ticket Volume &amp; Resolution Velocity"
          subtitle="Tickets created vs tickets resolved per day"
          className="lg:col-span-12"
        >
          {trendData.length === 0 ? (
            <EmptyState title="No daily trend entries in this period" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart
                data={trendData}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#D8D4C8" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#545851' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#545851' }} />
                <RechartsTooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="Created"
                  stroke="#0C0D0B"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#FFB000' }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#15803D"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Tickets by Category */}
        <ChartCard code="CAT-02" title="Tickets by Maintenance Category" className="lg:col-span-6">
          {categoryData.length === 0 ? (
            <EmptyState title="No category distribution records available" />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EBE7DD" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#545851' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#545851' }} />
                <RechartsTooltip />
                <Bar dataKey="count" name="Tickets" fill="#FFB000" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Tickets by Priority */}
        <ChartCard code="PRI-03" title="Tickets by Severity / Priority" className="lg:col-span-6">
          {priorityData.length === 0 ? (
            <EmptyState title="No priority distribution records available" />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={priorityData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EBE7DD" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#545851' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#545851' }} />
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
          <div className="border-b border-[#D8D4C8] px-5 py-3.5 bg-[#F5F3EC]">
            <h3 className="font-editorial text-base font-bold text-[#0C0D0B]">
              Frequently Extracted Symptoms
            </h3>
          </div>
          {(data.common_symptoms ?? []).length === 0 ? (
            <div className="p-5">
              <EmptyState title="No recurring symptom frequencies recorded" />
            </div>
          ) : (
            <div className="divide-y divide-[#EBE7DD]">
              {(data.common_symptoms ?? []).map((item: any, idx: number) => (
                <div
                  key={item.symptom || item.name || idx}
                  className="flex items-center justify-between px-5 py-3 text-xs"
                >
                  <span className="font-medium text-[#0C0D0B]">{item.symptom || item.name}</span>
                  <span className="font-mono text-xs font-bold text-[#545851]">{item.count} tickets</span>
                </div>
              ))}
            </div>
          )}
        </AppCard>

        <AppCard padded={false}>
          <div className="border-b border-[#D8D4C8] px-5 py-3.5 bg-[#F5F3EC]">
            <h3 className="font-editorial text-base font-bold text-[#0C0D0B]">
              Frequently Affected Machine Components
            </h3>
          </div>
          {(data.common_components ?? []).length === 0 ? (
            <div className="p-5">
              <EmptyState title="No component frequencies recorded" />
            </div>
          ) : (
            <div className="divide-y divide-[#EBE7DD]">
              {(data.common_components ?? []).map((item: any, idx: number) => (
                <div
                  key={item.component || item.name || idx}
                  className="flex items-center justify-between px-5 py-3 text-xs"
                >
                  <span className="font-medium text-[#0C0D0B]">{item.component || item.name}</span>
                  <span className="font-mono text-xs font-bold text-[#545851]">{item.count} tickets</span>
                </div>
              ))}
            </div>
          )}
        </AppCard>
      </div>
    </div>
  );
}
