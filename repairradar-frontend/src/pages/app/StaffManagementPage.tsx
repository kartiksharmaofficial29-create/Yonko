import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Power, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { authService, organizationService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { FilterBar } from '@/components/common/FilterBar';
import { SearchInput } from '@/components/common/SearchInput';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { AppBadge } from '@/components/ui/AppBadge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { formatDateShort } from '@/lib/utils';
import type { User } from '@/types';

const createSupervisorSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Enter full name (at least 2 characters).'),
    email: z.string().trim().email('Enter a valid work email address.'),
    phone_number: z.string().trim().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    password_confirm: z.string().min(1, 'Confirm the password.'),
  })
  .refine((d) => d.password === d.password_confirm, {
    message: 'Passwords do not match.',
    path: ['password_confirm'],
  });

type CreateSupervisorFormValues = z.infer<typeof createSupervisorSchema>;

const companySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters.'),
  industry: z.string().trim().optional(),
  location: z.string().trim().optional(),
  contact_email: z.string().trim().email('Enter a valid email.').optional().or(z.literal('')),
});

type CompanyFormValues = z.infer<typeof companySchema>;

export function StaffManagementPage() {
  useDocumentTitle('Staff & Supervisors');
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'inactive'>('all');
  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [companyModalOpen, setCompanyModalOpen] = React.useState(false);

  const supervisorsQuery = useQuery({
    queryKey: ['company-staff', 'supervisor', search],
    queryFn: ({ signal }) =>
      authService.listStaff(
        {
          role: 'supervisor',
          search: search.trim() || undefined,
        },
        signal
      ),
  });

  const orgQuery = useQuery({
    queryKey: ['organization', 'active'],
    queryFn: ({ signal }) => organizationService.getActive(signal),
  });

  const createForm = useForm<CreateSupervisorFormValues>({
    resolver: zodResolver(createSupervisorSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone_number: '',
      password: '',
      password_confirm: '',
    },
  });

  const companyForm = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    values: {
      name: orgQuery.data?.name || user?.organization_name || '',
      industry: orgQuery.data?.industry || '',
      location: orgQuery.data?.location || '',
      contact_email: orgQuery.data?.contact_email || '',
    },
  });

  const createSupervisorMutation = useMutation({
    mutationFn: (values: CreateSupervisorFormValues) =>
      authService.createStaff({
        role: 'supervisor',
        full_name: values.full_name,
        email: values.email,
        phone_number: values.phone_number || undefined,
        password: values.password,
        password_confirm: values.password_confirm,
      }),
    onSuccess: () => {
      toast.success(
        `Supervisor account created for ${user?.organization_name}. They can now log in on the Field App.`
      );
      queryClient.invalidateQueries({ queryKey: ['company-staff'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setCreateModalOpen(false);
      createForm.reset();
    },
    onError: (err) => {
      const normalized = normalizeApiError(err);
      toast.error(normalized.message);
      if (normalized.fieldErrors) {
        Object.entries(normalized.fieldErrors).forEach(([field, msg]) => {
          if (field === 'full_name' || field === 'email' || field === 'phone_number' || field === 'password' || field === 'password_confirm') {
            createForm.setError(field, { message: msg });
          }
        });
      }
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ target }: { target: User }) =>
      authService.updateStaff(target.id, { is_active: !(target.is_active ?? true) }),
    onSuccess: (updated) => {
      toast.success(
        `${updated.full_name} is now ${updated.is_active ? 'active' : 'deactivated'}.`
      );
      queryClient.invalidateQueries({ queryKey: ['company-staff'] });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const updateCompanyMutation = useMutation({
    mutationFn: (values: CompanyFormValues) => organizationService.updateActive(values),
    onSuccess: async () => {
      toast.success('Company workspace details updated.');
      queryClient.invalidateQueries({ queryKey: ['organization'] });
      await refreshUser();
      setCompanyModalOpen(false);
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const openCreateModal = () => {
    createForm.reset({
      full_name: '',
      email: '',
      phone_number: '',
      password: '',
      password_confirm: '',
    });
    setCreateModalOpen(true);
  };

  // Strictly scope this page to Supervisors (never Admins, never Technicians)
  const supervisors = React.useMemo(
    () => (supervisorsQuery.data ?? []).filter((member) => member.role === 'supervisor'),
    [supervisorsQuery.data]
  );

  const filteredSupervisors = React.useMemo(() => {
    if (statusFilter === 'active') return supervisors.filter((s) => s.is_active !== false);
    if (statusFilter === 'inactive') return supervisors.filter((s) => s.is_active === false);
    return supervisors;
  }, [supervisors, statusFilter]);

  const activeSupervisorCount = supervisors.filter((u) => u.is_active !== false).length;

  const columns: DataTableColumn<User>[] = [
    {
      key: 'full_name',
      header: 'Supervisor',
      render: (member) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={member.full_name} size="sm" />
          <div>
            <span className="block text-sm font-semibold text-[#1A1A1A]">{member.full_name}</span>
            <span className="font-mono text-[11px] text-[#737373]">{member.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role & App Access',
      render: (member) => (
        <div className="flex items-center gap-1.5">
          <AppBadge tone="green">{member.role}</AppBadge>
          <span className="text-[11px] text-[#8E8E93]">Field App</span>
        </div>
      ),
    },
    {
      key: 'phone_number',
      header: 'Contact',
      render: (member) => (
        <span className="font-mono text-xs text-[#737373]">
          {member.phone_number || '-'}
        </span>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (member) => (
        <AppBadge tone={member.is_active === false ? 'red' : 'green'}>
          {member.is_active === false ? 'Inactive' : 'Active'}
        </AppBadge>
      ),
    },
    {
      key: 'date_joined',
      header: 'Added',
      render: (member) => (
        <span className="font-mono text-xs text-[#737373]">
          {formatDateShort(member.date_joined)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (member) => (
        <AppButton
          size="sm"
          variant="ghost"
          onClick={() => toggleActiveMutation.mutate({ target: member })}
          disabled={toggleActiveMutation.isPending}
        >
          <Power className="h-3.5 w-3.5 mr-1" />
          {member.is_active === false ? 'Activate' : 'Deactivate'}
        </AppButton>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Supervisors"
        description={`Create and manage Supervisor accounts for ${user?.organization_name || 'your company'}. Supervisors sign in exclusively on the Field App.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AppButton variant="outline" size="sm" onClick={() => setCompanyModalOpen(true)}>
              <Building2 className="h-4 w-4 mr-1.5" />
              Company Settings
            </AppButton>
            <AppButton
              variant="primary"
              size="sm"
              onClick={openCreateModal}
            >
              <UserPlus className="h-4 w-4 mr-1.5" />
              Create Supervisor
            </AppButton>
          </div>
        }
      />

      {/* Company Info + Supervisor Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <AppCard>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#525252]">
              Company Tenant
            </span>
            <Building2 className="h-4 w-4 text-[#0071E3]" />
          </div>
          <p className="mt-2 text-lg font-bold text-[#1A1A1A]">
            {orgQuery.data?.name || user?.organization_name}
          </p>
          <p className="mt-1.5 text-xs text-[#8E8E93]">
            {[orgQuery.data?.industry, orgQuery.data?.location].filter(Boolean).join(' · ') ||
              `Workspace ID: ${orgQuery.data?.slug || user?.organization_slug || 'active'}`}
          </p>
        </AppCard>

        <AppCard>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#525252]">
              Total Supervisors (Field App)
            </span>
            <ShieldCheck className="h-4 w-4 text-[#1D1D1F]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#1A1A1A]">
            {supervisors.length}
          </p>
          <p className="mt-1.5 text-xs text-[#8E8E93]">
            Triage fault reports &amp; assign work orders
          </p>
        </AppCard>

        <AppCard>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#525252]">
              Active Supervisors
            </span>
            <UserCheck className="h-4 w-4 text-[#0F766E]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#1A1A1A]">
            {activeSupervisorCount}
          </p>
          <p className="mt-1.5 text-xs text-[#0F766E]">
            Authorized for Field App operations
          </p>
        </AppCard>
      </div>

      <FilterBar>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search supervisors by name or email..."
          className="w-full sm:max-w-xs"
        />
        <AppSelect
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
          options={[
            { label: 'All Statuses', value: 'all' },
            { label: 'Active', value: 'active' },
            { label: 'Inactive', value: 'inactive' },
          ]}
          className="w-full sm:w-44"
        />
      </FilterBar>

      <DataTable<User>
        data={filteredSupervisors}
        columns={columns}
        rowKey={(item) => String(item.id)}
        mobileRender={(member) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={member.full_name} size="sm" />
                <div className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[#1A1A1A]">
                    {member.full_name}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-[#737373]">
                    {member.email}
                  </span>
                </div>
              </div>
              <AppBadge tone={member.is_active === false ? 'red' : 'green'}>
                {member.is_active === false ? 'Inactive' : 'Active'}
              </AppBadge>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F3F3F5]">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#737373]">
                <AppBadge tone="green">{member.role}</AppBadge>
                <span>{member.phone_number || 'No phone'}</span>
                <span className="font-mono text-[11px]">{formatDateShort(member.date_joined)}</span>
              </div>
              <AppButton
                size="sm"
                variant="outline"
                onClick={() => toggleActiveMutation.mutate({ target: member })}
                disabled={toggleActiveMutation.isPending}
              >
                <Power className="h-3.5 w-3.5 mr-1" />
                {member.is_active === false ? 'Activate' : 'Deactivate'}
              </AppButton>
            </div>
          </div>
        )}
        isLoading={supervisorsQuery.isLoading}
        error={supervisorsQuery.isError ? normalizeApiError(supervisorsQuery.error).message : null}
        onRetry={() => supervisorsQuery.refetch()}
        emptyTitle="No supervisors found"
        emptyDescription='Use "Create Supervisor" to provision Field App supervisor credentials for your company. Technicians are managed on the Technicians page.'
      />

      {/* Create Supervisor Modal */}
      <Modal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        title="Create Supervisor Account"
        description={`Provision supervisor credentials scoped to ${user?.organization_name || 'your company'}.`}
        size="lg"
      >
        <form
          onSubmit={createForm.handleSubmit((vals) => createSupervisorMutation.mutate(vals))}
          noValidate
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <AppInput
              label="Full Name"
              required
              placeholder="e.g. Marcus Vance"
              error={createForm.formState.errors.full_name?.message}
              {...createForm.register('full_name')}
            />
            <AppInput
              label="Work Email"
              type="email"
              required
              placeholder="supervisor@company.com"
              error={createForm.formState.errors.email?.message}
              {...createForm.register('email')}
            />
          </div>

          <AppInput
            label="Phone Number"
            placeholder="+1-555-0199"
            error={createForm.formState.errors.phone_number?.message}
            {...createForm.register('phone_number')}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <AppInput
              label="Initial Password"
              type="password"
              required
              placeholder="Minimum 8 characters"
              error={createForm.formState.errors.password?.message}
              {...createForm.register('password')}
            />
            <AppInput
              label="Confirm Password"
              type="password"
              required
              placeholder="Re-enter password"
              error={createForm.formState.errors.password_confirm?.message}
              {...createForm.register('password_confirm')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <AppButton type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              variant="primary"
              isLoading={createSupervisorMutation.isPending}
            >
              Create Supervisor
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Edit Company Workspace Modal */}
      <Modal
        open={companyModalOpen}
        onOpenChange={setCompanyModalOpen}
        title="Company Workspace Settings"
        description="Update your company profile displayed across Admin and Field dashboards."
      >
        <form
          onSubmit={companyForm.handleSubmit((vals) => updateCompanyMutation.mutate(vals))}
          noValidate
          className="space-y-4"
        >
          <AppInput
            label="Company Name"
            required
            error={companyForm.formState.errors.name?.message}
            {...companyForm.register('name')}
          />
          <AppInput
            label="Industry"
            placeholder="e.g. Precision Manufacturing"
            {...companyForm.register('industry')}
          />
          <AppInput
            label="Primary Location"
            placeholder="e.g. Austin, TX - Plant 1"
            {...companyForm.register('location')}
          />
          <AppInput
            label="Operations Contact Email"
            type="email"
            placeholder="ops@company.com"
            error={companyForm.formState.errors.contact_email?.message}
            {...companyForm.register('contact_email')}
          />

          <div className="flex justify-end gap-2 pt-2">
            <AppButton type="button" variant="outline" onClick={() => setCompanyModalOpen(false)}>
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              variant="primary"
              isLoading={updateCompanyMutation.isPending}
            >
              Save Company Details
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
