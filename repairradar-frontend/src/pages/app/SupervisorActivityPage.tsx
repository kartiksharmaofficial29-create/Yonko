import * as React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Shield,
} from 'lucide-react';
import { toast } from 'sonner';
import { analyticsService } from '@/api/services/analytics.service';
import { normalizeApiError } from '@/api/client';
import { triggerBlobDownload } from '@/utils/exportReport';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { ErrorState } from '@/components/common/ErrorState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { cn, formatDateTime } from '@/lib/utils';
import type { ActivityLog } from '@/types';

const ACTION_LABELS: Record<string, { label: string; badgeClass: string }> = {
  report_created: {
    label: 'Report Logged',
    badgeClass: 'bg-[#F5F5F7] text-[#525252]',
  },
  report_analyzed: {
    label: 'NLP Triage',
    badgeClass: 'bg-[#EEF5FC] text-[#0071E3]',
  },
  report_reviewed: {
    label: 'Triage Confirmed',
    badgeClass: 'bg-[#F0FDFA] text-[#0F766E]',
  },
  ticket_converted: {
    label: 'Ticket Created',
    badgeClass: 'bg-[#F8FAFC] text-[#1D1D1F] border border-[#E5E7EB]',
  },
  technician_assigned: {
    label: 'Tech Assigned',
    badgeClass: 'bg-[#F5F5F7] text-[#262626]',
  },
  technician_reassigned: {
    label: 'Tech Reassigned',
    badgeClass: 'bg-[#F5F5F7] text-[#262626]',
  },
  ticket_in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-[#EEF5FC] text-[#0071E3]',
  },
  ticket_resolved: {
    label: 'Work Resolved',
    badgeClass: 'bg-[#F0FDFA] text-[#0F766E]',
  },
  ticket_closed: {
    label: 'Order Closed',
    badgeClass: 'bg-[#F5F5F7] text-[#1A1A1A]',
  },
  note_added: {
    label: 'Note Recorded',
    badgeClass: 'bg-[#F5F5F7] text-[#525252]',
  },
  supervisor_registered: {
    label: 'Supervisor Signup',
    badgeClass: 'bg-[#F0FDFA] text-[#0F766E]',
  },
  user_provisioned: {
    label: 'User Provisioned',
    badgeClass: 'bg-[#F0FDFA] text-[#0F766E]',
  },
  technician_status_changed: {
    label: 'Tech Status',
    badgeClass: 'bg-[#FEF2F2] text-[#B91C1C]',
  },
  technician_skills_updated: {
    label: 'Skills Updated',
    badgeClass: 'bg-[#EEF5FC] text-[#0071E3]',
  },
};

export function SupervisorActivityPage() {
  useDocumentTitle('Supervisor Activity Audit Log');
  const [searchParams, setSearchParams] = useSearchParams();

  const [page, setPage] = React.useState(1);
  const [actionFilter, setActionFilter] = React.useState(() => searchParams.get('action') || 'all');
  const [roleFilter, setRoleFilter] = React.useState('all');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [downloadingFormat, setDownloadingFormat] = React.useState<'pdf' | 'csv' | null>(null);
  const [exportError, setExportError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const activityQuery = useQuery({
    queryKey: [
      'supervisor-activity',
      page,
      actionFilter,
      roleFilter,
      dateFrom,
      dateTo,
      debouncedSearch,
    ],
    queryFn: ({ signal }) =>
      analyticsService.getSupervisorActivity(
        {
          page,
          page_size: 20,
          action: actionFilter !== 'all' ? actionFilter : undefined,
          actor_role: roleFilter !== 'all' ? roleFilter : undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          search: debouncedSearch || undefined,
        },
        signal
      ),
  });

  const logs = (activityQuery.data?.results || []).filter(
    (log: ActivityLog) => log.action !== 'admin_registered'
  );
  const totalCount = activityQuery.data?.count || 0;
  const totalPages = Math.ceil(totalCount / 20) || 1;

  const handleResetFilters = () => {
    setActionFilter('all');
    setRoleFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearchQuery('');
    setExportError(null);
    setPage(1);
    if (searchParams.has('action')) {
      setSearchParams({});
    }
  };

  const handleDownload = async (format: 'pdf' | 'csv') => {
    if (downloadingFormat) return;
    if (dateFrom && dateTo && dateFrom > dateTo) {
      const msg = 'Start date cannot be after end date.';
      setExportError(msg);
      toast.error(msg);
      return;
    }
    setExportError(null);
    setDownloadingFormat(format);
    try {
      const blob = await analyticsService.exportSupervisorActivity(format, {
        action: actionFilter !== 'all' ? actionFilter : undefined,
        actor_role: roleFilter !== 'all' ? roleFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: debouncedSearch || undefined,
      });
      const stamp = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(blob, `wapol-audit-report-${stamp}.${format}`);
      toast.success(`Audit report downloaded (${format.toUpperCase()}).`);
    } catch (err) {
      const msg = normalizeApiError(err).message || 'Failed to download audit report.';
      setExportError(msg);
      toast.error(msg);
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#212121] text-white">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h1 className="text-[22px] font-bold tracking-tight text-[#1A1A1A]">
              Supervisor Activity &amp; Audit Trail
            </h1>
          </div>
          <p className="mt-1 text-[12.5px] text-[#8E8E93]">
            Immutable chronological record of supervisor triage reviews, ticket assignments, technician daily status updates, and compliance events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AppButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => activityQuery.refetch()}
            isLoading={activityQuery.isFetching}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Refresh Log
          </AppButton>

          <AppButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleDownload('csv')}
            isLoading={downloadingFormat === 'csv'}
            loadingText="Downloading CSV..."
            disabled={Boolean(downloadingFormat)}
          >
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Download CSV
          </AppButton>

          <AppButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => handleDownload('pdf')}
            isLoading={downloadingFormat === 'pdf'}
            loadingText="Downloading PDF..."
            disabled={Boolean(downloadingFormat)}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Download PDF
          </AppButton>
        </div>
      </div>

      {exportError && (
        <ErrorAlert
          title="Audit Export Failed"
          message={exportError}
          onDismiss={() => setExportError(null)}
        />
      )}

      {/* Filter Toolbar */}
      <AppCard className="p-4">
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#646B66]"
                aria-hidden="true"
              />
              <AppInput
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search actor, action, ticket number..."
                className="pl-8 text-xs"
              />
            </div>
          </div>

          <div className="sm:col-span-3">
            <AppSelect
              value={actionFilter}
              onValueChange={(val) => {
                setActionFilter(val);
                setPage(1);
                if (val === 'all') {
                  setSearchParams({});
                } else {
                  setSearchParams({ action: val });
                }
              }}
              options={[
                { value: 'all', label: 'All Action Categories' },
                { value: 'technician_status_changed', label: 'Technician Status Update' },
                { value: 'report_created', label: 'Report Logged' },
                { value: 'report_analyzed', label: 'NLP Triage Run' },
                { value: 'report_reviewed', label: 'Triage Review Confirmed' },
                { value: 'ticket_converted', label: 'Ticket Converted' },
                { value: 'technician_assigned', label: 'Technician Assigned' },
                { value: 'ticket_in_progress', label: 'Moved to In Progress' },
                { value: 'ticket_resolved', label: 'Work Order Resolved' },
                { value: 'ticket_closed', label: 'Work Order Closed' },
                { value: 'note_added', label: 'Work Note Added' },
                { value: 'supervisor_registered', label: 'Supervisor Registered' },
                { value: 'user_provisioned', label: 'User Provisioned' },
              ]}
            />
          </div>

          <div className="sm:col-span-2">
            <AppSelect
              value={roleFilter}
              onValueChange={(val) => {
                setRoleFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Roles' },
                { value: 'supervisor', label: 'Supervisor' },
                { value: 'admin', label: 'Admin' },
                { value: 'technician', label: 'Technician' },
                { value: 'system', label: 'System' },
              ]}
            />
          </div>

          <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <AppInput
              type="date"
              aria-label="Filter start date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="text-xs"
            />
            <AppInput
              type="date"
              aria-label="Filter end date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="text-xs"
            />
          </div>
        </div>

        {(debouncedSearch || actionFilter !== 'all' || roleFilter !== 'all' || dateFrom || dateTo) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F3F5] pt-2.5 text-xs text-[#737373]">
            <span>
              Downloads include all matching records for your active filters
              {dateFrom || dateTo ? ` (${dateFrom || 'start'} to ${dateTo || 'today'})` : ''}.
            </span>
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="text-xs"
            >
              Reset Filters
            </AppButton>
          </div>
        )}
      </AppCard>

      {/* Activity Log Data Table */}
      {activityQuery.isLoading ? (
        <PageSkeleton />
      ) : activityQuery.isError ? (
        (() => {
          const normalized = normalizeApiError(activityQuery.error);
          return (
            <ErrorState
              title={normalized.title}
              message={normalized.message}
              onRetry={() => activityQuery.refetch()}
            />
          );
        })()
      ) : logs.length === 0 ? (
        <AppCard className="flex flex-col items-center justify-center p-12 text-center">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F5F7] text-[#737373]">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-[#1A1A1A]">
            No activity records found
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[#8E8E93]">
            {debouncedSearch || actionFilter !== 'all' || roleFilter !== 'all' || dateFrom || dateTo
              ? 'No activity matches the current query filters. Try adjusting your parameters or reset filters.'
              : 'Audit actions will automatically stream here as supervisors review reports, assign technicians, and close work orders.'}
          </p>
          {(debouncedSearch || actionFilter !== 'all' || roleFilter !== 'all' || dateFrom || dateTo) && (
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="mt-4"
            >
              Clear Filter Query
            </AppButton>
          )}
        </AppCard>
      ) : (
        <AppCard className="overflow-hidden p-0">
          <div className="md:overflow-x-auto md:px-4 md:py-3">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="hidden md:table-header-group">
                <tr className="rounded-[8px] bg-[#F7F7F8] text-[#8E8E93]">
                  <th className="px-4 py-2.5 font-medium rounded-l-[8px]">Timestamp</th>
                  <th className="px-4 py-2.5 font-medium">Actor</th>
                  <th className="px-4 py-2.5 font-medium">Action</th>
                  <th className="px-4 py-2.5 font-medium">Event Dossier / Description</th>
                  <th className="px-4 py-2.5 font-medium rounded-r-[8px]">Target Reference</th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group divide-y divide-[#F3F3F5] bg-white">
                {logs.map((log: ActivityLog) => {
                  const meta = ACTION_LABELS[log.action] || {
                    label: log.action.replace(/_/g, ' '),
                    badgeClass: 'bg-[#F5F5F7] text-[#525252]',
                  };

                  return (
                    <tr
                      key={log.id}
                      className="block md:table-row p-4 md:p-0 space-y-1.5 md:space-y-0 transition-colors hover:bg-[#FAFAFB]"
                    >
                      <td className="block md:table-cell whitespace-nowrap md:px-4 md:py-3 font-mono text-[11px] text-[#8E8E93]">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="block md:table-cell md:px-4 md:py-3">
                        <div className="flex flex-wrap items-center gap-1.5 md:flex-col md:items-start md:gap-0">
                          <span className="font-semibold text-[#1A1A1A]">
                            {log.actor_name || 'System Service'}
                          </span>
                          <span className="font-mono text-[10px] uppercase text-[#8E8E93]">
                            {log.actor_role}
                            {log.actor_email ? ` · ${log.actor_email}` : ''}
                          </span>
                        </div>
                      </td>
                      <td className="block md:table-cell whitespace-nowrap md:px-4 md:py-3">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                            meta.badgeClass
                          )}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="block md:table-cell md:px-4 md:py-3">
                        <p className="md:max-w-md text-xs text-[#262626] leading-relaxed">
                          {log.description}
                        </p>
                      </td>
                      <td className="block md:table-cell whitespace-nowrap pt-1 md:pt-0 md:px-4 md:py-3">
                        {log.target_type === 'ticket' && log.target_id ? (
                          <Link
                            to={`/tickets/${log.target_id}`}
                            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0071E3] hover:underline"
                          >
                            <span>WO #{log.target_id}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        ) : log.target_type === 'fault_report' && log.target_id ? (
                          <Link
                            to="/reports"
                            className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#737373] hover:text-[#1A1A1A]"
                          >
                            <span>Report #{log.target_id}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        ) : log.target_type === 'technician' && log.target_id ? (
                          <Link
                            to="/technicians"
                            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0071E3] hover:underline"
                          >
                            <span>Tech #{log.target_id}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="font-mono text-[11px] text-[#8E8E93]">
                            {log.target_type ? `${log.target_type}:${log.target_id || '-'}` : '-'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-[#F3F3F5] bg-[#FAFAFB] px-4 py-3 text-xs text-[#737373]">
              <div>
                Showing <span className="font-semibold text-[#1A1A1A]">{logs.length}</span> of{' '}
                <span className="font-semibold text-[#1A1A1A]">{totalCount}</span> activity records
              </div>
              <div className="flex items-center gap-2">
                <AppButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                  Previous
                </AppButton>
                <span className="font-mono text-xs">
                  Page {page} of {totalPages}
                </span>
                <AppButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5 ml-1" aria-hidden="true" />
                </AppButton>
              </div>
            </div>
          )}
        </AppCard>
      )}
    </div>
  );
}