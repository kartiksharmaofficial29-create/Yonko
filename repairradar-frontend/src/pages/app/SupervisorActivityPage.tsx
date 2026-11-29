import * as React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Shield,
} from 'lucide-react';
import { analyticsService } from '@/api/services/analytics.service';
import { normalizeApiError } from '@/api/client';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { ErrorState } from '@/components/common/ErrorState';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { cn, formatDateTime } from '@/lib/utils';
import type { ActivityLog } from '@/types';

const ACTION_LABELS: Record<string, { label: string; badgeClass: string }> = {
  report_created: {
    label: 'Report Logged',
    badgeClass: 'bg-[#EBF3FB] text-[#0A58CA] border-[#B6D4FE]',
  },
  report_analyzed: {
    label: 'NLP Triage',
    badgeClass: 'bg-[#FFF8EB] text-[#996A00] border-[#FFE699]',
  },
  report_reviewed: {
    label: 'Triage Confirmed',
    badgeClass: 'bg-[#E9F7EF] text-[#146C43] border-[#A3CFBB]',
  },
  ticket_converted: {
    label: 'Ticket Created',
    badgeClass: 'bg-[#FFF3CD] text-[#664D03] border-[#FFECB5]',
  },
  technician_assigned: {
    label: 'Tech Assigned',
    badgeClass: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]',
  },
  technician_reassigned: {
    label: 'Tech Reassigned',
    badgeClass: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]',
  },
  ticket_in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-[#FFF8EB] text-[#996A00] border-[#FFE699]',
  },
  ticket_resolved: {
    label: 'Work Resolved',
    badgeClass: 'bg-[#E9F7EF] text-[#146C43] border-[#A3CFBB]',
  },
  ticket_closed: {
    label: 'Order Closed',
    badgeClass: 'bg-[#EFEFEA] text-[#111613] border-[#D1D5CE]',
  },
  note_added: {
    label: 'Note Recorded',
    badgeClass: 'bg-[#F4F5F2] text-[#545851] border-[#E5E7E2]',
  },
  supervisor_registered: {
    label: 'Supervisor Signup',
    badgeClass: 'bg-[#EBF3FB] text-[#0A58CA] border-[#B6D4FE]',
  },
  user_provisioned: {
    label: 'User Provisioned',
    badgeClass: 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]',
  },
};

export function SupervisorActivityPage() {
  useDocumentTitle('Supervisor Activity Audit Log');

  const [page, setPage] = React.useState(1);
  const [actionFilter, setActionFilter] = React.useState('all');
  const [roleFilter, setRoleFilter] = React.useState('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const activityQuery = useQuery({
    queryKey: ['supervisor-activity', page, actionFilter, roleFilter, debouncedSearch],
    queryFn: ({ signal }) =>
      analyticsService.getSupervisorActivity(
        {
          page,
          page_size: 20,
          action: actionFilter !== 'all' ? actionFilter : undefined,
          actor_role: roleFilter !== 'all' ? roleFilter : undefined,
          search: debouncedSearch || undefined,
        },
        signal
      ),
  });

  const logs = activityQuery.data?.results || [];
  const totalCount = activityQuery.data?.count || 0;
  const totalPages = Math.ceil(totalCount / 20) || 1;

  const handleResetFilters = () => {
    setActionFilter('all');
    setRoleFilter('all');
    setSearchQuery('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] bg-[#1C5D43] text-white">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h1 className="font-editorial text-2xl font-bold tracking-tight text-[#111613] sm:text-3xl">
              Supervisor Activity &amp; Audit Trail
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#646B66]">
            Immutable chronological record of supervisor triage reviews, ticket assignments, status updates, and compliance events.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
        </div>
      </div>

      {/* Filter Toolbar */}
      <AppCard className="p-4">
        <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-5">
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
              }}
              options={[
                { value: 'all', label: 'All Action Categories' },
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

          <div className="sm:col-span-2 flex justify-end">
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="w-full text-xs"
            >
              Reset Filters
            </AppButton>
          </div>
        </div>
      </AppCard>

      {/* Activity Log Data Table */}
      {activityQuery.isLoading ? (
        <PageSkeleton />
      ) : activityQuery.isError ? (
        <ErrorState
          message={normalizeApiError(activityQuery.error).message}
          onRetry={() => activityQuery.refetch()}
        />
      ) : logs.length === 0 ? (
        <AppCard className="flex flex-col items-center justify-center p-12 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] text-[#646B66]">
            <Activity className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-3 font-editorial text-lg font-bold text-[#111613]">
            No activity records found
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[#646B66]">
            {debouncedSearch || actionFilter !== 'all' || roleFilter !== 'all'
              ? 'No activity matches the current query filters. Try adjusting your parameters or reset filters.'
              : 'Audit actions will automatically stream here as supervisors review reports, assign technicians, and close work orders.'}
          </p>
          {(debouncedSearch || actionFilter !== 'all' || roleFilter !== 'all') && (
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
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E7E2] bg-[#F4F5F2] font-mono uppercase tracking-wider text-[#646B66]">
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Event Dossier / Description</th>
                  <th className="px-4 py-3 font-medium">Target Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7E2] bg-white">
                {logs.map((log: ActivityLog) => {
                  const meta = ACTION_LABELS[log.action] || {
                    label: log.action.replace(/_/g, ' '),
                    badgeClass: 'bg-[#F4F5F2] text-[#545851] border-[#E5E7E2]',
                  };

                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-[#F9FAF8]"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#646B66]">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <span className="font-semibold text-[#111613]">
                            {log.actor_name || 'System Service'}
                          </span>
                          <span className="font-mono text-[10px] uppercase text-[#646B66]">
                            {log.actor_role}
                            {log.actor_email ? ` · ${log.actor_email}` : ''}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-[3px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase',
                            meta.badgeClass
                          )}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="max-w-md text-xs text-[#111613] leading-relaxed">
                          {log.description}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {log.target_type === 'ticket' && log.target_id ? (
                          <Link
                            to={`/tickets/${log.target_id}`}
                            className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#1C5D43] hover:underline"
                          >
                            <span>WO #{log.target_id}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        ) : log.target_type === 'fault_report' && log.target_id ? (
                          <Link
                            to="/reports"
                            className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#646B66] hover:text-[#111613]"
                          >
                            <span>Report #{log.target_id}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="font-mono text-[11px] text-[#8A8F86]">
                            {log.target_type ? `${log.target_type}:${log.target_id || '-'}` : '—'}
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
            <div className="flex items-center justify-between border-t border-[#E5E7E2] bg-[#F4F5F2] px-4 py-3 text-xs text-[#646B66]">
              <div>
                Showing <span className="font-bold text-[#111613]">{logs.length}</span> of{' '}
                <span className="font-bold text-[#111613]">{totalCount}</span> activity records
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