import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FilePlus2 } from 'lucide-react';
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
import { AppBadge, CategoryBadge, PriorityBadge } from '@/components/ui/AppBadge';
import { formatDateTime } from '@/lib/utils';
import type { FaultReport } from '@/types';

export function FaultReportsListPage() {
  useDocumentTitle('Fault Report Archive');
  const navigate = useNavigate();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [page, setPage] = React.useState(1);

  const debouncedSearch = useDebounce(search, 300);

  const reportsQuery = useQuery({
    queryKey: ['fault-reports', { search: debouncedSearch, status: statusFilter, page }],
    queryFn: ({ signal }) =>
      faultReportsService.list({ search: debouncedSearch, status: statusFilter, page }, signal),
  });

  const columns: DataTableColumn<FaultReport>[] = [
    {
      key: 'id',
      header: 'Report Ref',
      render: (r) => (
        <span className="font-mono text-xs font-bold text-[#0C0D0B]">
          {r.ticket_number ? `Ticket ${r.ticket_number}` : `FR-${r.id}`}
        </span>
      ),
    },
    {
      key: 'machine',
      header: 'Machine Asset',
      render: (r) => (
        <div>
          <span className="block text-sm font-semibold text-[#0C0D0B]">{r.machine_name ?? `#${r.machine}`}</span>
          {r.machine_location && (
            <span className="font-mono text-[11px] text-[#545851]">{r.machine_location}</span>
          )}
        </div>
      ),
    },
    {
      key: 'raw_text',
      header: 'Fault Description',
      render: (r) => (
        <p className="max-w-md truncate text-sm text-[#0C0D0B]">
          {r.raw_text || r.description}
        </p>
      ),
    },
    {
      key: 'nlp',
      header: 'Triage Category & Priority',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoryBadge category={r.final_category || r.nlp_analysis?.suggested_category || 'unknown'} />
          <PriorityBadge priority={r.final_priority || r.nlp_analysis?.suggested_priority || 'medium'} />
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Triage Lifecycle',
      render: (r) => {
        const isConverted = Boolean(r.ticket_id || r.converted_ticket_id || r.status === 'converted_to_ticket');
        if (isConverted) {
          return <AppBadge tone="green">Converted to Ticket</AppBadge>;
        }
        if (r.status === 'analyzed' || r.status === 'under_review') {
          return <AppBadge tone="amber">Awaiting Supervisor Review</AppBadge>;
        }
        if (r.status === 'discarded') {
          return <AppBadge tone="red">Discarded</AppBadge>;
        }
        return <AppBadge tone="neutral">Draft</AppBadge>;
      },
    },
    {
      key: 'created_at',
      header: 'Logged Date',
      render: (r) => (
        <span className="font-mono text-xs text-[#545851]">
          {formatDateTime(r.created_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="02 // FAULT REPORT ARCHIVE"
        title="Fault Reports"
        description="Plain-language fault reports captured from the plant floor and their human-in-the-loop review status."
        actions={
          <AppButton asChild variant="primary" className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]">
            <Link to="/reports/new">
              <FilePlus2 className="h-4 w-4 mr-1.5" aria-hidden="true" />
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
          placeholder="Search machine or fault description..."
          className="min-w-[240px] flex-1"
        />
        <AppSelect
          label="Lifecycle State"
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Lifecycle States' },
            { value: 'draft', label: 'Draft' },
            { value: 'analyzed', label: 'Awaiting Review' },
            { value: 'converted_to_ticket', label: 'Converted to Ticket' },
            { value: 'discarded', label: 'Discarded' },
          ]}
          className="w-48"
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
        emptyTitle="No fault reports recorded"
        emptyDescription="Submit a new fault report to run NLP triage and convert to a maintenance work order."
        emptyAction={
          <AppButton asChild variant="primary" size="sm" className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]">
            <Link to="/reports/new">Create Fault Report</Link>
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
    </div>
  );
}
