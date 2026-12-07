import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Download, FilePlus2, FileSpreadsheet, FileText, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { techniciansService, ticketsService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDebounce } from '@/hooks/useDebounce';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { FilterBar } from '@/components/common/FilterBar';
import { SearchInput } from '@/components/common/SearchInput';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { AppButton } from '@/components/ui/AppButton';
import { AppSelect } from '@/components/ui/AppSelect';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { CategoryBadge, PriorityBadge, StatusBadge } from '@/components/ui/AppBadge';
import { Avatar } from '@/components/ui/Avatar';
import { formatDateShort } from '@/lib/utils';
import { triggerBlobDownload } from '@/utils/exportReport';
import { canCreateFaultReport } from '@/utils/workflow';
import type { MaintenanceCategory, Ticket, TicketPriority, TicketStatus } from '@/types';

export function TicketsListPage() {
  useDocumentTitle('Tickets Management');
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = React.useState(searchParams.get('search') ?? '');
  const [status, setStatus] = React.useState<TicketStatus | 'all'>(
    (searchParams.get('status') as TicketStatus | null) ?? 'all'
  );
  const [category, setCategory] = React.useState<MaintenanceCategory | 'all'>(
    (searchParams.get('category') as MaintenanceCategory | null) ?? 'all'
  );
  const [priority, setPriority] = React.useState<TicketPriority | 'all'>(
    (searchParams.get('priority') as TicketPriority | null) ?? 'all'
  );
  const [technicianId, setTechnicianId] = React.useState<string>(
    searchParams.get('technician_id') ?? 'all'
  );
  const [ordering, setOrdering] = React.useState<string>('-created_at');
  const [page, setPage] = React.useState(1);
  const [exportingId, setExportingId] = React.useState<string | number | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  React.useEffect(() => {
    const paramSearch = searchParams.get('search') ?? '';
    if (paramSearch !== search) {
      setSearch(paramSearch);
    }
  }, [searchParams]);

  const canFilterByTech = user?.role === 'supervisor' || user?.role === 'admin';

  const techniciansQuery = useQuery({
    queryKey: ['technicians', 'filter'],
    enabled: canFilterByTech,
    queryFn: ({ signal }) => techniciansService.list(undefined, signal),
  });

  const ticketsQuery = useQuery({
    queryKey: [
      'tickets',
      {
        search: debouncedSearch,
        status,
        category,
        priority,
        technician_id: technicianId,
        ordering,
        page,
      },
    ],
    queryFn: ({ signal }) =>
      ticketsService.list(
        {
          search: debouncedSearch || undefined,
          status,
          category,
          priority,
          technician_id: canFilterByTech ? technicianId : undefined,
          ordering,
          page,
        },
        signal
      ),
  });

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setCategory('all');
    setPriority('all');
    setTechnicianId('all');
    setOrdering('-created_at');
    setPage(1);
    setSearchParams({});
  };

  const handleRowAuditDownload = async (ticket: Ticket, format: 'pdf' | 'xlsx' | 'csv') => {
    setExportingId(ticket.id);
    try {
      const safeNum = ticket.ticket_number.replace(/[^a-zA-Z0-9_-]+/g, '_') || `ticket_${ticket.id}`;
      if (format === 'pdf') {
        const blob = await ticketsService.exportAuditReportPdf(ticket.id);
        triggerBlobDownload(blob, `${safeNum}_audit_report.pdf`);
        toast.success(`PDF audit report downloaded for ${ticket.ticket_number}.`);
      } else if (format === 'xlsx') {
        const blob = await ticketsService.exportAuditReportExcel(ticket.id);
        triggerBlobDownload(blob, `${safeNum}_audit_report.xlsx`);
        toast.success(`Excel audit report (.xlsx) downloaded for ${ticket.ticket_number}.`);
      } else {
        const blob = await ticketsService.exportAuditReportCsv(ticket.id);
        triggerBlobDownload(blob, `${safeNum}_audit_report.csv`);
        toast.success(`CSV audit log downloaded for ${ticket.ticket_number}.`);
      }
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setExportingId(null);
    }
  };

  const columns: DataTableColumn<Ticket>[] = [
    {
      key: 'ticket_number',
      header: 'Ticket ID',
      sortable: true,
      render: (t) => (
        <span className="font-mono text-xs font-semibold text-[#1A1A1A]">
          {t.ticket_number}
        </span>
      ),
    },
    {
      key: 'machine_name',
      header: 'Machine Asset',
      sortable: true,
      render: (t) => (
        <div>
          <span className="block text-sm font-semibold text-[#1A1A1A]">{t.machine_name}</span>
          {t.machine_location && (
            <span className="text-[11px] text-[#737373]">{t.machine_location}</span>
          )}
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Work Order Title',
      render: (t) => (
        <div className="max-w-xs">
          <p className="truncate text-sm font-medium text-[#1A1A1A]">
            {t.title || t.summary || 'Maintenance Ticket'}
          </p>
          {t.component && (
            <span className="text-[11px] text-[#737373]">{t.component}</span>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      render: (t) => <CategoryBadge category={t.category} />,
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      render: (t) => <PriorityBadge priority={t.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'assigned_technician',
      header: 'Assigned Tech',
      render: (t) => {
        const name = t.assigned_technician_name || t.assigned_technician?.full_name;
        return name ? (
          <div className="flex items-center gap-2">
            <Avatar name={name} size="sm" />
            <span className="text-xs font-semibold text-[#1A1A1A]">{name}</span>
          </div>
        ) : (
          <span className="text-xs text-[#8E8E93]">Unassigned</span>
        );
      },
    },
    {
      key: 'created_at',
      header: 'Logged Date',
      sortable: true,
      render: (t) => (
        <span className="font-mono text-xs text-[#737373]">
          {formatDateShort(t.created_at)}
        </span>
      ),
    },
    {
      key: 'audit',
      header: 'Audit',
      render: (t) => (
        <div onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Download audit report for ${t.ticket_number}`}
                isLoading={exportingId === t.id}
                loadingText="Exporting..."
                className="h-7 px-2.5 text-xs text-[#1D1D1F]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Audit</span>
                <ChevronDown className="h-3 w-3 text-[#8E8E93]" aria-hidden="true" />
              </AppButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={() => handleRowAuditDownload(t, 'xlsx')}>
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>Excel Audit (.xlsx)</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => handleRowAuditDownload(t, 'pdf')}>
                <FileText className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
                <span>Download PDF (.pdf)</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => handleRowAuditDownload(t, 'csv')}>
                <Download className="h-3.5 w-3.5 text-[#52525B]" aria-hidden="true" />
                <span>CSV Audit Log</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={user?.role === 'technician' ? 'My Assigned Tickets' : 'Work Order Management'}
        description={
          user?.role === 'technician'
            ? 'All active maintenance tickets assigned to your queue. Update status from Assigned to In Progress to Resolved, and record repair notes.'
            : 'Track, filter, and assign maintenance work orders across the single plant facility.'
        }
        actions={
          canCreateFaultReport(user?.role) ? (
            <AppButton asChild variant="primary">
              <Link to="/reports/new">
                <FilePlus2 className="h-4 w-4 mr-1.5" aria-hidden="true" />
                New Fault Report
              </Link>
            </AppButton>
          ) : null
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search ticket ID, title, or machine..."
          className="w-full min-w-0 sm:min-w-[220px] sm:flex-1"
        />

        <AppSelect
          label="Status"
          value={status}
          onValueChange={(v) => {
            setStatus(v as TicketStatus | 'all');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'open', label: 'Open' },
            { value: 'assigned', label: 'Assigned' },
            { value: 'in_progress', label: 'In Progress' },
            { value: 'on_hold', label: 'On Hold' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'closed', label: 'Closed' },
          ]}
          className="w-full sm:w-40"
        />

        <AppSelect
          label="Category"
          value={category}
          onValueChange={(v) => {
            setCategory(v as MaintenanceCategory | 'all');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Categories' },
            { value: 'mechanical', label: 'Mechanical' },
            { value: 'electrical', label: 'Electrical' },
            { value: 'hydraulic', label: 'Hydraulic' },
            { value: 'pneumatic', label: 'Pneumatic' },
            { value: 'unknown', label: 'Unknown' },
          ]}
          className="w-full sm:w-40"
        />

        <AppSelect
          label="Priority"
          value={priority}
          onValueChange={(v) => {
            setPriority(v as TicketPriority | 'all');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Priorities' },
            { value: 'urgent', label: 'Urgent (P1)' },
            { value: 'critical', label: 'Critical (P1)' },
            { value: 'high', label: 'High (P2)' },
            { value: 'medium', label: 'Medium (P3)' },
            { value: 'low', label: 'Low (P4)' },
          ]}
          className="w-full sm:w-40"
        />

        {canFilterByTech && (
          <AppSelect
            label="Technician"
            value={technicianId}
            onValueChange={(v) => {
              setTechnicianId(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Technicians' },
              ...(techniciansQuery.data?.results ?? []).map((tech) => ({
                value: String(tech.id),
                label: tech.full_name || tech.name || `Technician #${tech.id}`,
              })),
            ]}
            className="w-full sm:w-44"
          />
        )}

        <AppButton
          type="button"
          variant="outline"
          size="sm"
          onClick={resetFilters}
          className="w-full sm:w-auto sm:self-end"
        >
          <RotateCcw className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
          Reset
        </AppButton>
      </FilterBar>

      <DataTable
        data={ticketsQuery.data?.results ?? []}
        columns={columns}
        rowKey={(ticket) => ticket.id}
        isLoading={ticketsQuery.isLoading}
        error={ticketsQuery.isError ? normalizeApiError(ticketsQuery.error).message : null}
        onRetry={() => ticketsQuery.refetch()}
        onRowClick={(ticket) => navigate(`/tickets/${ticket.id}`)}
        sortValue={ordering}
        onSortChange={(next) => {
          setOrdering(next);
          setPage(1);
        }}
        mobileRender={(t) => {
          const techName = t.assigned_technician_name || t.assigned_technician?.full_name;
          return (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#1A1A1A]">
                  {t.ticket_number}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <PriorityBadge priority={t.priority} />
                  <StatusBadge status={t.status} />
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1A1A1A] leading-snug">
                  {t.title || t.summary || 'Maintenance Ticket'}
                </p>
                <p className="mt-0.5 text-xs text-[#737373]">
                  {t.machine_name}
                  {t.machine_location ? ` · ${t.machine_location}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F3F3F5]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#525252]">
                  <CategoryBadge category={t.category} />
                  <span>{techName || 'Unassigned'}</span>
                  <span className="font-mono text-[11px] text-[#8E8E93]">
                    {formatDateShort(t.created_at)}
                  </span>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <AppButton
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Download audit report for ${t.ticket_number}`}
                        isLoading={exportingId === t.id}
                        loadingText="Exporting..."
                        className="h-8 px-2.5 text-xs text-[#1D1D1F]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Audit</span>
                        <ChevronDown className="h-3 w-3 text-[#8E8E93]" aria-hidden="true" />
                      </AppButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem onSelect={() => handleRowAuditDownload(t, 'xlsx')}>
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                        <span>Excel Audit (.xlsx)</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => handleRowAuditDownload(t, 'pdf')}>
                        <FileText className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
                        <span>Download PDF (.pdf)</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => handleRowAuditDownload(t, 'csv')}>
                        <Download className="h-3.5 w-3.5 text-[#52525B]" aria-hidden="true" />
                        <span>CSV Audit Log</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          );
        }}
        emptyTitle={
          user?.role === 'technician'
            ? 'No tickets currently assigned to you'
            : 'No maintenance tickets match the selected filters'
        }
        emptyDescription={
          user?.role === 'technician'
            ? 'When a supervisor assigns a work order to your queue, it will appear here.'
            : 'Adjust your search queries or filter attributes to locate tickets.'
        }
      />

      <Pagination
        page={page}
        totalCount={ticketsQuery.data?.count ?? 0}
        pageSize={20}
        onPageChange={setPage}
      />
    </div>
  );
}
