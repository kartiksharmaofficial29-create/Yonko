import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { faultReportsService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { FilterBar } from '@/components/common/FilterBar';
import { SearchInput } from '@/components/common/SearchInput';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { AppButton } from '@/components/ui/AppButton';
import { AppSelect } from '@/components/ui/AppSelect';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AppBadge, CategoryBadge, PriorityBadge } from '@/components/ui/AppBadge';
import { formatDateTime } from '@/lib/utils';
import type { FaultReport } from '@/types';

export function FaultReportsListPage() {
  useDocumentTitle('Fault Reports');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [page, setPage] = React.useState(1);
  const [discardTarget, setDiscardTarget] = React.useState<FaultReport | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const reportsQuery = useQuery({
    queryKey: ['fault-reports', { search: debouncedSearch, status: statusFilter, page }],
    queryFn: ({ signal }) =>
      faultReportsService.list({ search: debouncedSearch, status: statusFilter, page }, signal),
  });

  const discardMutation = useMutation({
    mutationFn: (id: string | number) => faultReportsService.discard(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fault-reports'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDiscardTarget(null);
      toast.success('Fault report marked as discarded.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const columns: DataTableColumn<FaultReport>[] = [
    {
      key: 'id',
      header: 'Report',
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-[#1A1A1A]">
          {r.ticket_number ? r.ticket_number : `FR-${r.id}`}
        </span>
      ),
    },
    {
      key: 'machine',
      header: 'Machine',
      render: (r) => (
        <div>
          <span className="block text-sm font-medium text-[#1A1A1A]">
            {r.machine_name ?? `Asset #${r.machine}`}
          </span>
          {r.machine_location && (
            <span className="text-[11px] text-[#8E8E93]">{r.machine_location}</span>
          )}
        </div>
      ),
    },
    {
      key: 'raw_text',
      header: 'Fault Description',
      render: (r) => (
        <p className="max-w-sm truncate text-xs text-[#525252]">
          {r.normalized_text || r.raw_text || r.description}
        </p>
      ),
    },
    {
      key: 'classification',
      header: 'Classification',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoryBadge category={r.final_category || r.nlp_analysis?.suggested_category || 'unknown'} />
          <PriorityBadge priority={r.final_priority || r.nlp_analysis?.suggested_priority || 'medium'} />
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        const isConverted = Boolean(r.ticket_id || r.converted_ticket_id || r.status === 'converted_to_ticket');
        if (isConverted) {
          return <AppBadge tone="green">Converted</AppBadge>;
        }
        if (r.status === 'analyzed' || r.status === 'under_review') {
          return <AppBadge tone="amber">Awaiting Review</AppBadge>;
        }
        if (r.status === 'discarded') {
          return <AppBadge tone="red">Discarded</AppBadge>;
        }
        return <AppBadge tone="neutral">Draft</AppBadge>;
      },
    },
    {
      key: 'created_at',
      header: 'Logged',
      render: (r) => (
        <span className="text-xs text-[#737373]">{formatDateTime(r.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (r) => {
        const ticketId = r.ticket_id || r.converted_ticket_id;
        return (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {ticketId ? (
              <AppButton asChild type="button" variant="outline" size="sm">
                <Link to={`/tickets/${ticketId}`}>
                  <span>Work Order</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
              </AppButton>
            ) : (
              <>
                <AppButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/reports/new?reportId=${r.id}`)}
                >
                  Review
                </AppButton>
                {r.status !== 'discarded' && (
                  <AppButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Discard report FR-${r.id}`}
                    onClick={() => setDiscardTarget(r)}
                    className="text-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </AppButton>
                )}
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fault Reports"
        description="Floor fault reports, triage review status, and linked maintenance work orders."
        actions={
          <AppButton asChild variant="primary">
            <Link to="/reports/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Fault Report
            </Link>
          </AppButton>
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search machine, location, description, or ticket..."
          className="w-full min-w-0 sm:min-w-[220px] sm:flex-1"
        />
        <AppSelect
          label="Status"
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'draft', label: 'Draft' },
            { value: 'analyzed', label: 'Awaiting Review' },
            { value: 'under_review', label: 'Under Review' },
            { value: 'converted_to_ticket', label: 'Converted to Ticket' },
            { value: 'discarded', label: 'Discarded' },
          ]}
          className="w-full sm:w-48"
        />
      </FilterBar>

      <DataTable
        data={reportsQuery.data?.results ?? []}
        columns={columns}
        rowKey={(r) => r.id}
        isLoading={reportsQuery.isLoading}
        error={reportsQuery.isError ? normalizeApiError(reportsQuery.error).message : null}
        onRetry={() => reportsQuery.refetch()}
        onRowClick={(report) => {
          const ticketId = report.ticket_id || report.converted_ticket_id;
          if (ticketId) {
            navigate(`/tickets/${ticketId}`);
          } else {
            navigate(`/reports/new?reportId=${report.id}`);
          }
        }}
        mobileRender={(r) => {
          const ticketId = r.ticket_id || r.converted_ticket_id;
          const isConverted = Boolean(ticketId || r.status === 'converted_to_ticket');
          return (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#1A1A1A]">
                  {r.ticket_number ? r.ticket_number : `FR-${r.id}`}
                </span>
                {isConverted ? (
                  <AppBadge tone="green">Converted</AppBadge>
                ) : r.status === 'analyzed' || r.status === 'under_review' ? (
                  <AppBadge tone="amber">Awaiting Review</AppBadge>
                ) : r.status === 'discarded' ? (
                  <AppBadge tone="red">Discarded</AppBadge>
                ) : (
                  <AppBadge tone="neutral">Draft</AppBadge>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1A1A1A]">
                  {r.machine_name ?? `Asset #${r.machine}`}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-[#525252]">
                  {r.normalized_text || r.raw_text || r.description}
                </p>
              </div>
              <div
                className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F3F3F5]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <CategoryBadge category={r.final_category || r.nlp_analysis?.suggested_category || 'unknown'} />
                  <PriorityBadge priority={r.final_priority || r.nlp_analysis?.suggested_priority || 'medium'} />
                </div>
                <div className="flex items-center gap-1.5">
                  {ticketId ? (
                    <AppButton asChild type="button" variant="outline" size="sm">
                      <Link to={`/tickets/${ticketId}`}>
                        <span>Work Order</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </AppButton>
                  ) : (
                    <>
                      <AppButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/reports/new?reportId=${r.id}`)}
                      >
                        Review
                      </AppButton>
                      {r.status !== 'discarded' && (
                        <AppButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Discard report FR-${r.id}`}
                          onClick={() => setDiscardTarget(r)}
                          className="text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </AppButton>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        }}
        emptyTitle="No fault reports recorded"
        emptyDescription="Submit a fault report to review triage fields and dispatch a work order."
        emptyAction={
          <AppButton asChild variant="primary" size="sm">
            <Link to="/reports/new">New Fault Report</Link>
          </AppButton>
        }
      />

      {reportsQuery.data && (
        <Pagination
          page={page}
          totalCount={reportsQuery.data.count}
          pageSize={20}
          onPageChange={setPage}
        />
      )}

      <ConfirmDialog
        open={Boolean(discardTarget)}
        onOpenChange={(open) => !open && setDiscardTarget(null)}
        title={`Discard Report FR-${discardTarget?.id ?? ''}?`}
        description="This marks the fault report as discarded so it no longer appears in the active triage queue."
        confirmLabel="Discard Report"
        isLoading={discardMutation.isPending}
        onConfirm={() => discardTarget && discardMutation.mutate(discardTarget.id)}
      />
    </div>
  );
}
