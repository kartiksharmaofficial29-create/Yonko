import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Power, ShieldCheck, UserPlus, Users, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { authService, organizationService, techniciansService } from '@/api/services';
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

const createStaffSchema = z
  .object({
    role: z.enum(['supervisor', 'technician']),
    full_name: z.string().trim().min(2, 'Enter full name (at least 2 characters).'),
    email: z.string().trim().email('Enter a valid work email address.'),
    phone_number: z.string().trim().optional(),
    service_area: z.string().trim().optional(),
    years_of_experience: z.coerce.number().min(0).optional(),
    expertise_description: z.string().trim().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    password_confirm: z.string().min(1, 'Confirm the password.'),
  })
  .refine((d) => d.password === d.password_confirm, {
    message: 'Passwords do not match.',
    path: ['password_confirm'],
  });

type CreateStaffFormValues = z.infer<typeof createStaffSchema>;

const companySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters.'),
  industry: z.string().trim().optional(),
  location: z.string().trim().optional(),
  contact_email: z.string().trim().email('Enter a valid email.').optional().or(z.literal('')),
});

type CompanyFormValues = z.infer<typeof companySchema>;

export function StaffManagementPage() {
  useDocumentTitle('Company Staff & Supervisors');
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<'all' | 'supervisor' | 'technician' | 'admin'>('all');
  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [companyModalOpen, setCompanyModalOpen] = React.useState(false);

  const staffQuery = useQuery({
    queryKey: ['company-staff', roleFilter, search],
    queryFn: ({ signal }) =>
      authService.listStaff(
        {
          role: roleFilter !== 'all' ? roleFilter : undefined,
          search: search.trim() || undefined,
        },
        signal
      ),
  });

  const orgQuery = useQuery({
    queryKey: ['organization', 'active'],
    queryFn: ({ signal }) => organizationService.getActive(signal),
  });

  const createForm = useForm<CreateStaffFormValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      role: 'supervisor',
      full_name: '',
      email: '',
      phone_number: '',
      service_area: 'Plant Floor - Zone A',
      years_of_experience: 2,
      expertise_description: '',
      password: '',
      password_confirm: '',
    },
  });

  const selectedRole = createForm.watch('role');

  const companyForm = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    values: {
      name: orgQuery.data?.name || user?.organization_name || '',
      industry: orgQuery.data?.industry || '',
      location: orgQuery.data?.location || '',
      contact_email: orgQuery.data?.contact_email || '',
    },
  });

  const createStaffMutation = useMutation({
    mutationFn: async (values: CreateStaffFormValues) => {
      if (values.role === 'technician') {
        return techniciansService.create({
          full_name: values.full_name,
          email: values.email,
          password: values.password,
          phone_number: values.phone_number || undefined,
          service_area: values.service_area || 'Plant Floor',
          years_of_experience: values.years_of_experience ?? 0,
          expertise_description: values.expertise_description || '',
        });
      }
      return authService.createStaff({
        role: 'supervisor',
        full_name: values.full_name,
        email: values.email,
        phone_number: values.phone_number || undefined,
        password: values.password,
        password_confirm: values.password_confirm,
      });
    },
    onSuccess: (_data, variables) => {
      toast.success(
        `${variables.role === 'supervisor' ? 'Supervisor' : 'Technician'} account created for ${user?.organization_name}. They can now log in on the Field App.`
      );
      queryClient.invalidateQueries({ queryKey: ['company-staff'] });
      queryClient.invalidateQueries({ queryKey: ['technicians'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setCreateModalOpen(false);
      createForm.reset();
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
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

  const openCreateModal = (role: 'supervisor' | 'technician') => {
    createForm.reset({
      role,
      full_name: '',
      email: '',
      phone_number: '',
      service_area: 'Plant Floor - Zone A',
      years_of_experience: 2,
      expertise_description: '',
      password: '',
      password_confirm: '',
    });
    setCreateModalOpen(true);
  };

  const staffList = staffQuery.data ?? [];
  const supervisorCount = staffList.filter((u) => u.role === 'supervisor').length;
  const techCount = staffList.filter((u) => u.role === 'technician').length;

  const columns: DataTableColumn<User>[] = [
    {
      key: 'full_name',
      header: 'Staff Member',
      render: (member) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={member.full_name} size="sm" />
          <div>
            <span className="block text-sm font-semibold text-[#0C0D0B]">{member.full_name}</span>
            <span className="font-mono text-[11px] text-[#545851]">{member.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role & App Access',
      render: (member) => (
        <div className="flex items-center gap-1.5">
          <AppBadge
            tone={
              member.role === 'admin'
                ? 'amber'
                : member.role === 'supervisor'
                ? 'green'
                : 'neutral'
            }
          >
            {member.role}
          </AppBadge>
          <span className="font-mono text-[10px] text-[#646B66]">
            {member.role === 'admin' ? 'Admin App' : 'Field App'}
          </span>
        </div>
      ),
    },
    {
      key: 'phone_number',
      header: 'Contact',
      render: (member) => (
        <span className="font-mono text-xs text-[#545851]">
          {member.phone_number || '—'}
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
        <span className="font-mono text-xs text-[#545851]">
          {formatDateShort(member.date_joined)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (member) =>
        member.id === user?.id ? (
          <span className="font-mono text-[10px] text-[#8A8F86]">Current Admin</span>
        ) : (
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
        eyebrow="COMPANY WORKSPACE & STAFF PROVISIONING"
        title="Staff & Supervisors"
        description={`Create and manage Supervisor and Technician credentials for ${user?.organization_name || 'your company'}. Field staff sign in exclusively on the Field App.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AppButton variant="outline" size="sm" onClick={() => setCompanyModalOpen(true)}>
              <Building2 className="h-4 w-4 mr-1.5" />
              Company Settings
            </AppButton>
            <AppButton variant="outline" size="sm" onClick={() => openCreateModal('technician')}>
              <Wrench className="h-4 w-4 mr-1.5" />
              Add Technician
            </AppButton>
            <AppButton
              variant="primary"
              size="sm"
              className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]"
              onClick={() => openCreateModal('supervisor')}
            >
              <UserPlus className="h-4 w-4 mr-1.5" />
              Create Supervisor
            </AppButton>
          </div>
        }
      />

      {/* Company Info + Role Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <AppCard className="border-l-4 border-l-[#1C5D43]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1C5D43]">
              Company Tenant
            </span>
            <Building2 className="h-4 w-4 text-[#1C5D43]" />
          </div>
          <p className="mt-1 font-editorial text-lg font-bold text-[#0C0D0B]">
            {orgQuery.data?.name || user?.organization_name}
          </p>
          <p className="mt-1 text-xs text-[#545851]">
            {[orgQuery.data?.industry, orgQuery.data?.location].filter(Boolean).join(' · ') ||
              `Workspace ID: ${orgQuery.data?.slug || user?.organization_slug || 'active'}`}
          </p>
        </AppCard>

        <AppCard className="border-l-4 border-l-[#FFB000]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#996A00]">
              Supervisors (Field App)
            </span>
            <ShieldCheck className="h-4 w-4 text-[#FFB000]" />
          </div>
          <p className="mt-1 font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {supervisorCount}
          </p>
          <p className="mt-1 text-xs text-[#545851]">
            Triage fault reports &amp; assign work orders
          </p>
        </AppCard>

        <AppCard className="border-l-4 border-l-[#15803D]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#15803D]">
              Technicians (Field App)
            </span>
            <Users className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-1 font-editorial text-2xl font-bold tabular-nums text-[#0C0D0B]">
            {techCount}
          </p>
          <p className="mt-1 text-xs text-[#545851]">
            Execute assigned work orders &amp; log resolutions
          </p>
        </AppCard>
      </div>

      <FilterBar>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search staff by name or email..."
          className="sm:max-w-xs"
        />
        <AppSelect
          value={roleFilter}
          onValueChange={(v) => setRoleFilter(v as typeof roleFilter)}
          options={[
            { label: 'All Company Roles', value: 'all' },
            { label: 'Supervisors', value: 'supervisor' },
            { label: 'Technicians', value: 'technician' },
            { label: 'Company Admins', value: 'admin' },
          ]}
          className="sm:w-52"
        />
      </FilterBar>

      <DataTable<User>
        data={staffList}
        columns={columns}
        rowKey={(item) => String(item.id)}
        isLoading={staffQuery.isLoading}
        emptyTitle="No staff members match this filter"
        emptyDescription='Use "Create Supervisor" or "Add Technician" to provision Field App credentials for your company.'
      />

      {/* Create Supervisor / Technician Modal */}
      <Modal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        title={selectedRole === 'supervisor' ? 'Create Supervisor Account' : 'Create Technician Account'}
        description={`Provision credentials scoped to ${user?.organization_name || 'your company'}.`}
        size="lg"
      >
        <form
          onSubmit={createForm.handleSubmit((vals) => createStaffMutation.mutate(vals))}
          className="space-y-4"
        >
          <AppSelect
            label="Staff Role"
            value={selectedRole}
            onValueChange={(v) => createForm.setValue('role', v as 'supervisor' | 'technician')}
            options={[
              { label: 'Supervisor (Triage, Reports, Dispatch)', value: 'supervisor' },
              { label: 'Technician (Assigned Work Orders & Repairs)', value: 'technician' },
            ]}
          />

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
              placeholder="staff@company.com"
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

          {selectedRole === 'technician' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <AppInput
                label="Service Area"
                placeholder="Plant Floor - Zone A"
                {...createForm.register('service_area')}
              />
              <AppInput
                label="Years of Experience"
                type="number"
                {...createForm.register('years_of_experience')}
              />
            </div>
          )}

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
              className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]"
              isLoading={createStaffMutation.isPending}
            >
              Create {selectedRole === 'supervisor' ? 'Supervisor' : 'Technician'}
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
