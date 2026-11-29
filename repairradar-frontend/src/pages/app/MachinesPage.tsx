import * as React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { machinesService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDebounce } from '@/hooks/useDebounce';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { FilterBar } from '@/components/common/FilterBar';
import { SearchInput } from '@/components/common/SearchInput';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { AppTextarea } from '@/components/ui/AppTextarea';
import {
  MachineCriticalityBadge,
  MachineStatusBadge,
  PriorityBadge,
  StatusBadge,
} from '@/components/ui/AppBadge';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { canManageMachines } from '@/utils/workflow';
import type { Machine, MachineCriticality, MachineStatus } from '@/types';

const machineSchema = z.object({
  code: z.string().trim().min(2, 'Enter a machine identifier code.'),
  name: z.string().trim().min(2, 'Enter machine name.'),
  type: z.string().trim().optional(),
  location: z.string().trim().optional(),
  department: z.string().trim().optional(),
  manufacturer: z.string().trim().optional(),
  model_number: z.string().trim().optional(),
  serial_number: z.string().trim().optional(),
  status: z.enum(['operational', 'maintenance', 'offline', 'decommissioned']),
  criticality: z.enum(['low', 'medium', 'high', 'critical']),
  description: z.string().trim().optional(),
});

type MachineFormValues = z.infer<typeof machineSchema>;

export function MachinesPage() {
  useDocumentTitle('Machines');
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = canManageMachines(user?.role);

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [criticalityFilter, setCriticalityFilter] = React.useState('all');
  const [page, setPage] = React.useState(1);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingMachine, setEditingMachine] = React.useState<Machine | null>(null);
  const [selectedMachine, setSelectedMachine] = React.useState<Machine | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Machine | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const machinesQuery = useQuery({
    queryKey: [
      'machines',
      { search: debouncedSearch, status: statusFilter, criticality: criticalityFilter, page },
    ],
    queryFn: ({ signal }) =>
      machinesService.list(
        {
          search: debouncedSearch || undefined,
          status: statusFilter,
          criticality: criticalityFilter,
          page,
        },
        signal
      ),
  });

  const machineTicketsQuery = useQuery({
    queryKey: ['machine', selectedMachine?.id, 'tickets'],
    enabled: Boolean(selectedMachine),
    queryFn: ({ signal }) => machinesService.getRecentTickets(selectedMachine!.id, signal),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<MachineFormValues>({
    resolver: zodResolver(machineSchema),
    defaultValues: {
      code: '',
      name: '',
      type: '',
      location: '',
      department: '',
      manufacturer: '',
      model_number: '',
      serial_number: '',
      status: 'operational',
      criticality: 'medium',
      description: '',
    },
  });

  const openCreateModal = () => {
    setEditingMachine(null);
    reset({
      code: '',
      name: '',
      type: '',
      location: '',
      department: '',
      manufacturer: '',
      model_number: '',
      serial_number: '',
      status: 'operational',
      criticality: 'medium',
      description: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (machine: Machine) => {
    setEditingMachine(machine);
    reset({
      code: machine.code,
      name: machine.name,
      type: machine.type ?? '',
      location: machine.location ?? '',
      department: machine.department ?? '',
      manufacturer: machine.manufacturer ?? '',
      model_number: machine.model_number ?? '',
      serial_number: machine.serial_number ?? '',
      status: machine.status,
      criticality: machine.criticality,
      description: machine.description ?? '',
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: MachineFormValues) => {
      const payload: any = {
        ...values,
        machine_type: values.type || (values as any).machine_type || 'Industrial Asset',
      };
      return editingMachine
        ? machinesService.update(editingMachine.id, payload)
        : machinesService.create(payload);
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['machines'] });
      if (selectedMachine && String(selectedMachine.id) === String(saved.id)) {
        setSelectedMachine(saved);
      }
      setModalOpen(false);
      toast.success(editingMachine ? 'Machine updated.' : 'Machine registered.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => machinesService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines'] });
      setDeleteTarget(null);
      setSelectedMachine(null);
      toast.success('Machine removed or deactivated.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const columns: DataTableColumn<Machine>[] = [
    {
      key: 'code',
      header: 'Asset ID',
      render: (m) => <span className="font-mono text-xs font-semibold">{m.code}</span>,
    },
    {
      key: 'name',
      header: 'Machine',
      render: (m) => (
        <div>
          <span className="block text-sm font-medium">{m.name}</span>
          {m.type && <span className="font-mono text-[11px] text-[var(--text-muted)]">{m.type}</span>}
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location / Line',
      render: (m) => <span className="text-xs">{m.location || m.department || '-'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => <MachineStatusBadge status={m.status} />,
    },
    {
      key: 'criticality',
      header: 'Criticality',
      render: (m) => <MachineCriticalityBadge criticality={m.criticality} />,
    },
    {
      key: 'open_ticket_count',
      header: 'Open Tickets',
      render: (m) => (
        <span className="font-mono text-xs">{m.open_ticket_count ?? 0}</span>
      ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: 'Actions',
            render: (m: Machine) => (
              <div
                className="flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <AppButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${m.name}`}
                  onClick={() => openEditModal(m)}
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                </AppButton>
                <AppButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${m.name}`}
                  onClick={() => setDeleteTarget(m)}
                  className="text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </AppButton>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="04 // ASSET REGISTRY"
        title="Machines"
        description="Registered factory equipment, operational status, criticality tier, and maintenance history."
        actions={
          canEdit && (
            <AppButton type="button" variant="primary" onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Machine
            </AppButton>
          )
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search asset code, name, manufacturer, or location..."
          className="min-w-[240px] flex-1"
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
            { value: 'operational', label: 'Operational' },
            { value: 'maintenance', label: 'In Maintenance' },
            { value: 'offline', label: 'Offline' },
            { value: 'decommissioned', label: 'Decommissioned' },
          ]}
          className="w-44"
        />
        <AppSelect
          label="Criticality"
          value={criticalityFilter}
          onValueChange={(v) => {
            setCriticalityFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Tiers' },
            { value: 'critical', label: 'Tier 0 · Critical' },
            { value: 'high', label: 'Tier 1 · High' },
            { value: 'medium', label: 'Tier 2 · Standard' },
            { value: 'low', label: 'Tier 3 · Low' },
          ]}
          className="w-44"
        />
      </FilterBar>

      <DataTable
        data={machinesQuery.data?.results ?? []}
        columns={columns}
        rowKey={(m) => m.id}
        isLoading={machinesQuery.isLoading}
        error={machinesQuery.isError ? normalizeApiError(machinesQuery.error).message : null}
        onRetry={() => machinesQuery.refetch()}
        onRowClick={(m) => setSelectedMachine(m)}
        emptyTitle="No machines registered"
        emptyDescription="Add plant machines so supervisors can attach fault reports to verified assets."
        emptyAction={
          canEdit ? (
            <AppButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
              Add First Machine
            </AppButton>
          ) : undefined
        }
      />

      {machinesQuery.data && (
        <Pagination page={page} totalCount={machinesQuery.data.count} onPageChange={setPage} />
      )}

      {/* Machine Detail Drawer */}
      <Drawer
        open={Boolean(selectedMachine)}
        onOpenChange={(open) => !open && setSelectedMachine(null)}
        title={selectedMachine ? `${selectedMachine.code}: ${selectedMachine.name}` : 'Machine'}
        description={selectedMachine?.type || 'Machine Asset Specification'}
      >
        {selectedMachine && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <MachineStatusBadge status={selectedMachine.status} />
              <MachineCriticalityBadge criticality={selectedMachine.criticality} />
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-muted)]/40 p-4 text-xs">
              <div>
                <dt className="font-mono text-[10px] uppercase text-[var(--text-muted)]">Location</dt>
                <dd className="mt-0.5 font-medium">{selectedMachine.location || '-'}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase text-[var(--text-muted)]">Department</dt>
                <dd className="mt-0.5 font-medium">{selectedMachine.department || '-'}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase text-[var(--text-muted)]">Manufacturer</dt>
                <dd className="mt-0.5 font-medium">{selectedMachine.manufacturer || '-'}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase text-[var(--text-muted)]">Model / Serial</dt>
                <dd className="mt-0.5 font-mono">
                  {[selectedMachine.model_number, selectedMachine.serial_number]
                    .filter(Boolean)
                    .join(' / ') || '-'}
                </dd>
              </div>
            </dl>

            {selectedMachine.description && (
              <div>
                <h4 className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Asset Notes
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed">{selectedMachine.description}</p>
              </div>
            )}

            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <h4 className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Recent Machine Tickets
              </h4>

              {machineTicketsQuery.isLoading ? (
                <LoadingSkeleton className="h-24" />
              ) : machineTicketsQuery.isError ? (
                <ErrorState
                  message={normalizeApiError(machineTicketsQuery.error).message}
                  onRetry={() => machineTicketsQuery.refetch()}
                />
              ) : (machineTicketsQuery.data?.length ?? 0) === 0 ? (
                <EmptyState title="No maintenance tickets logged for this machine" />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-[4px] border border-[var(--border-subtle)]">
                  {machineTicketsQuery.data?.map((ticket) => (
                    <Link
                      key={ticket.id}
                      to={`/tickets/${ticket.id}`}
                      className="block p-3 transition-colors hover:bg-[var(--bg-muted)]/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold">
                          {ticket.ticket_number}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <PriorityBadge priority={ticket.priority} />
                          <StatusBadge status={ticket.status} />
                        </div>
                      </div>
                      <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                        {ticket.summary}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Machine Modal */}
      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingMachine ? `Edit ${editingMachine.code}` : 'Register Machine'}
        description="Configure asset identification, criticality tier, and operational status."
        size="lg"
        footer={
          <>
            <AppButton type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              form="machine-form"
              variant="primary"
              isLoading={saveMutation.isPending}
            >
              {editingMachine ? 'Save Changes' : 'Register Machine'}
            </AppButton>
          </>
        }
      >
        <form
          id="machine-form"
          onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
          className="grid gap-4 sm:grid-cols-2"
        >
          <AppInput
            label="Asset Code"
            required
            placeholder="e.g. CNC-04"
            error={errors.code?.message}
            {...register('code')}
          />
          <AppInput
            label="Machine Name"
            required
            placeholder="e.g. Haas VF-4 Machining Center"
            error={errors.name?.message}
            {...register('name')}
          />
          <AppInput label="Machine Type" placeholder="e.g. Vertical CNC Mill" {...register('type')} />
          <AppInput label="Location / Bay" placeholder="e.g. Building A · Bay 02" {...register('location')} />
          <AppInput label="Department" placeholder="e.g. Precision Machining" {...register('department')} />
          <AppInput label="Manufacturer" placeholder="e.g. Haas Automation" {...register('manufacturer')} />
          <AppInput label="Model Number" placeholder="e.g. VF-4SS" {...register('model_number')} />
          <AppInput label="Serial Number" placeholder="e.g. SN-882410" {...register('serial_number')} />

          <AppSelect
            label="Operational Status"
            value={watch('status')}
            onValueChange={(v) => setValue('status', v as MachineStatus)}
            options={[
              { value: 'operational', label: 'Operational' },
              { value: 'maintenance', label: 'In Maintenance' },
              { value: 'offline', label: 'Offline' },
              { value: 'decommissioned', label: 'Decommissioned' },
            ]}
          />
          <AppSelect
            label="Criticality Tier"
            value={watch('criticality')}
            onValueChange={(v) => setValue('criticality', v as MachineCriticality)}
            options={[
              { value: 'critical', label: 'Tier 0 · Critical' },
              { value: 'high', label: 'Tier 1 · High' },
              { value: 'medium', label: 'Tier 2 · Standard' },
              { value: 'low', label: 'Tier 3 · Low' },
            ]}
          />
          <div className="sm:col-span-2">
            <AppTextarea label="Notes" rows={3} {...register('description')} />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Remove ${deleteTarget?.name ?? 'Machine'}?`}
        description="This action deactivates or removes the asset record from active selection depending on linked ticket history."
        confirmLabel="Confirm Removal"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
