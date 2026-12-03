import * as React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, Power, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { techniciansService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { FilterBar } from '@/components/common/FilterBar';
import { SearchInput } from '@/components/common/SearchInput';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { AppTextarea } from '@/components/ui/AppTextarea';
import {
  AvailabilityBadge,
  PriorityBadge,
  StatusBadge,
} from '@/components/ui/AppBadge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Technician } from '@/types';

const technicianSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter technician full name.'),
  email: z.string().trim().email('Enter valid work email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').optional().or(z.literal('')),
  employee_code: z.string().trim().optional(),
  phone_number: z.string().trim().optional(),
  years_of_experience: z.coerce.number().min(0),
  service_area: z.string().trim().optional(),
  expertise_description: z.string().trim().optional(),
  availability: z.enum(['available', 'on_job', 'leave', 'inactive', 'busy', 'off_duty', 'unavailable']),
  selected_skills: z.array(z.number()),
});

type TechnicianFormValues = z.infer<typeof technicianSchema>;

export function TechniciansPage() {
  useDocumentTitle('Technician Roster Management');
  const queryClient = useQueryClient();

  const [search, setSearch] = React.useState('');
  const [availabilityFilter, setAvailabilityFilter] = React.useState('all');

  const [techModalOpen, setTechModalOpen] = React.useState(false);
  const [editingTech, setEditingTech] = React.useState<Technician | null>(null);
  const [selectedTech, setSelectedTech] = React.useState<Technician | null>(null);
  const [toggleTarget, setToggleTarget] = React.useState<Technician | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const techniciansQuery = useQuery({
    queryKey: [
      'technicians',
      { search: debouncedSearch, availability: availabilityFilter },
    ],
    queryFn: ({ signal }) =>
      techniciansService.list(
        {
          search: debouncedSearch || undefined,
          availability: availabilityFilter,
        },
        signal
      ),
  });

  const skillsQuery = useQuery({
    queryKey: ['technicians', 'skills'],
    queryFn: ({ signal }) => techniciansService.getSkills(signal),
  });

  const workloadQuery = useQuery({
    queryKey: ['technician', selectedTech?.id, 'workload'],
    enabled: Boolean(selectedTech),
    queryFn: ({ signal }) => techniciansService.getWorkload(selectedTech!.id, signal),
  });

  const techForm = useForm<TechnicianFormValues>({
    resolver: zodResolver(technicianSchema),
    defaultValues: {
      full_name: '',
      email: '',
      password: '',
      employee_code: '',
      phone_number: '',
      years_of_experience: 0,
      service_area: '',
      expertise_description: '',
      availability: 'available',
      selected_skills: [],
    },
  });

  const openCreateTech = () => {
    setEditingTech(null);
    techForm.reset({
      full_name: '',
      email: '',
      password: '',
      employee_code: '',
      phone_number: '',
      years_of_experience: 1,
      service_area: 'Plant Floor - Zone A',
      expertise_description: '',
      availability: 'available',
      selected_skills: [],
    });
    setTechModalOpen(true);
  };

  const openEditTech = (tech: Technician) => {
    setEditingTech(tech);
    const existingSkillIds: number[] = Array.isArray(tech.skills)
      ? tech.skills.map((s: any) => (typeof s === 'object' ? s.id : Number(s))).filter(Boolean)
      : [];
    techForm.reset({
      full_name: tech.full_name || tech.name || '',
      email: tech.email || '',
      password: '',
      employee_code: tech.employee_code || '',
      phone_number: tech.phone_number || tech.phone || '',
      years_of_experience: tech.years_of_experience || 0,
      service_area: tech.service_area || '',
      expertise_description: tech.expertise_description || '',
      availability: tech.availability || 'available',
      selected_skills: existingSkillIds,
    });
    setTechModalOpen(true);
  };

  const saveTechMutation = useMutation({
    mutationFn: (values: TechnicianFormValues) => {
      if (!editingTech && (!values.password || values.password.length < 8)) {
        throw new Error('Provide an initial password (min 8 characters) for provisioning this account.');
      }
      const payload: any = {
        full_name: values.full_name,
        email: values.email,
        employee_code: values.employee_code || undefined,
        phone_number: values.phone_number || undefined,
        years_of_experience: values.years_of_experience,
        service_area: values.service_area || undefined,
        expertise_description: values.expertise_description || undefined,
        availability: values.availability as any,
        skill_ids: values.selected_skills,
      };
      if (values.password && values.password.trim()) {
        payload.password = values.password.trim();
      }
      return editingTech
        ? techniciansService.update(editingTech.id, payload)
        : techniciansService.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['technicians'] });
      setTechModalOpen(false);
      toast.success(editingTech ? 'Technician profile updated.' : 'Technician account provisioned successfully.');
    },
    onError: (err) => {
      const normalized = normalizeApiError(err);
      toast.error(normalized.message);
      if (normalized.fieldErrors) {
        Object.entries(normalized.fieldErrors).forEach(([field, msg]) => {
          if (field === 'full_name' || field === 'email' || field === 'password' || field === 'employee_code' || field === 'phone_number' || field === 'service_area') {
            techForm.setError(field, { message: msg });
          }
        });
      }
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (tech: Technician) => {
      const nextAvailability = tech.availability === 'inactive' ? 'available' : 'inactive';
      return techniciansService.update(tech.id, { availability: nextAvailability as any });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['technicians'] });
      setToggleTarget(null);
      toast.success('Technician status updated.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const availableSkills = skillsQuery.data ?? [];

  const techColumns: DataTableColumn<Technician>[] = [
    {
      key: 'full_name',
      header: 'Technician Profile',
      render: (t) => {
        const displayName = t.full_name || t.name || `Technician #${t.id}`;
        return (
          <div className="flex items-center gap-3">
            <Avatar name={displayName} />
            <div>
              <span className="block text-sm font-bold text-[#0C0D0B]">{displayName}</span>
              <span className="font-mono text-[11px] text-[#545851]">
                {t.employee_code ? `${t.employee_code} · ` : ''}
                {t.email}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'skills',
      header: 'Certified Competencies',
      render: (t) => {
        const skillsText = Array.isArray(t.skills)
          ? t.skills.map((s: any) => (typeof s === 'object' ? s.name : s)).join(' · ')
          : '-';
        return (
          <div className="max-w-xs space-y-0.5">
            <p className="truncate text-xs font-semibold text-[#0C0D0B]">{skillsText || 'General'}</p>
            <p className="truncate font-mono text-[11px] text-[#545851]">
              {t.expertise_description || t.service_area || 'Plant Floor'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'availability',
      header: 'Availability',
      render: (t) => <AvailabilityBadge availability={t.availability} />,
    },
    {
      key: 'active_tickets_count',
      header: 'Active Workload',
      render: (t) => (
        <span className="font-mono text-xs font-bold text-[#0C0D0B]">
          {t.active_tickets_count ?? t.active_ticket_count ?? 0} active tickets
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (t) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <AppButton
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit ${t.full_name || t.name}`}
            onClick={() => openEditTech(t)}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          </AppButton>
          <AppButton
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Toggle active for ${t.full_name || t.name}`}
            onClick={() => setToggleTarget(t)}
            className="text-[#8A8F86] hover:text-[#0C0D0B]"
          >
            <Power className="h-3.5 w-3.5" aria-hidden="true" />
          </AppButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="05 // ADMIN MANAGEMENT"
        title="Technician Directory"
        description="Internal technician accounts and profile management. Technicians cannot self-register and are provisioned directly by an authorized Plant Admin."
        actions={
          <AppButton
            type="button"
            variant="primary"
            onClick={openCreateTech}
            className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]"
          >
            <UserPlus className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Provision Technician
          </AppButton>
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => setSearch(v)}
          placeholder="Search by name, email, or employee code..."
          className="min-w-[240px] flex-1"
        />
        <AppSelect
          label="Availability Status"
          value={availabilityFilter}
          onValueChange={(v) => setAvailabilityFilter(v)}
          options={[
            { value: 'all', label: 'All Availability' },
            { value: 'available', label: 'Available' },
            { value: 'on_job', label: 'On Job' },
            { value: 'leave', label: 'On Leave' },
            { value: 'inactive', label: 'Inactive' },
          ]}
          className="w-48"
        />
      </FilterBar>

      <DataTable
        data={techniciansQuery.data?.results ?? []}
        columns={techColumns}
        rowKey={(t) => t.id}
        isLoading={techniciansQuery.isLoading}
        error={techniciansQuery.isError ? normalizeApiError(techniciansQuery.error).message : null}
        onRetry={() => techniciansQuery.refetch()}
        onRowClick={(tech) => setSelectedTech(tech)}
        emptyTitle="No technicians found"
        emptyDescription="Provision a new technician account to assign work orders."
        emptyAction={
          <AppButton
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateTech}
            className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]"
          >
            Provision First Technician
          </AppButton>
        }
      />

      {/* Provision / Edit Technician Modal */}
      <Modal
        open={techModalOpen}
        onOpenChange={(open) => !open && setTechModalOpen(false)}
        title={editingTech ? `Edit ${editingTech.full_name || editingTech.name}` : 'Provision Internal Technician'}
        description={
          editingTech
            ? 'Update technician contact details, certification skills, and shift availability.'
            : 'Admins create technician credentials directly. The technician will log in using this email and password.'
        }
        size="lg"
      >
        <form
          onSubmit={techForm.handleSubmit((values) => saveTechMutation.mutate(values))}
          noValidate
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <AppInput
              label="Full Name"
              required
              placeholder="e.g. Liam Vance"
              error={techForm.formState.errors.full_name?.message}
              {...techForm.register('full_name')}
            />
            <AppInput
              label="Work Email"
              type="email"
              required
              placeholder="liam.vance@plant.example"
              error={techForm.formState.errors.email?.message}
              {...techForm.register('email')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <AppInput
              label={editingTech ? 'New Password (Leave blank to keep)' : 'Initial Password'}
              type="password"
              required={!editingTech}
              placeholder="Minimum 8 characters"
              error={techForm.formState.errors.password?.message}
              {...techForm.register('password')}
            />
            <AppInput
              label="Employee ID Code"
              placeholder="e.g. TECH-008"
              {...techForm.register('employee_code')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <AppInput
              label="Phone Number"
              placeholder="+1-555-0192"
              {...techForm.register('phone_number')}
            />
            <AppInput
              label="Years of Experience"
              type="number"
              min={0}
              {...techForm.register('years_of_experience')}
            />
            <AppSelect
              label="Availability Status"
              value={techForm.watch('availability')}
              onValueChange={(val) => techForm.setValue('availability', val as any)}
              options={[
                { value: 'available', label: 'Available' },
                { value: 'on_job', label: 'On Job' },
                { value: 'leave', label: 'On Leave' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          </div>

          <AppInput
            label="Service Area / Assigned Plant Bay"
            placeholder="e.g. CNC Bay 2 / Precision Line"
            {...techForm.register('service_area')}
          />

          {/* Skill Checkbox Selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0C0D0B]">
              Certified Skill Specializations
            </label>
            <div className="grid grid-cols-2 gap-2 rounded-[4px] border border-[#D8D4C8] bg-[#F5F3EC] p-3 sm:grid-cols-3">
              {availableSkills.map((skill) => {
                const selectedList = techForm.watch('selected_skills') || [];
                const isChecked = selectedList.includes(skill.id);
                return (
                  <label key={skill.id} className="flex items-center gap-2 text-xs text-[#0C0D0B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          techForm.setValue('selected_skills', [...selectedList, skill.id]);
                        } else {
                          techForm.setValue(
                            'selected_skills',
                            selectedList.filter((id) => id !== skill.id)
                          );
                        }
                      }}
                      className="rounded border-[#8A8F86] text-[#FFB000] focus:ring-[#FFB000]"
                    />
                    <span>{skill.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <AppTextarea
            label="Technical Expertise Description (Semantic Matching)"
            rows={3}
            placeholder="Describe technical strengths, machine models serviced, and diagnostic certifications. The matching engine compares this against fault descriptions."
            {...techForm.register('expertise_description')}
          />

          <div className="flex justify-end gap-2 border-t border-[#D8D4C8] pt-4">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setTechModalOpen(false)}
            >
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              variant="primary"
              className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]"
              isLoading={saveTechMutation.isPending}
            >
              {editingTech ? 'Save Profile' : 'Provision Account'}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* Workload Drawer */}
      <Drawer
        open={Boolean(selectedTech)}
        onOpenChange={(open) => !open && setSelectedTech(null)}
        title={selectedTech?.full_name || selectedTech?.name || 'Technician Workload'}
        description={`Current active assignments and profile details for ${selectedTech?.full_name || selectedTech?.name}.`}
        className="max-w-xl"
      >
        {selectedTech && (
          <div className="space-y-6">
            <div className="rounded-[4px] border border-[#D8D4C8] bg-[#F5F3EC] p-4">
              <div className="flex items-center gap-3">
                <Avatar name={selectedTech.full_name || selectedTech.name} size="lg" />
                <div>
                  <h3 className="font-editorial text-base font-bold text-[#0C0D0B]">
                    {selectedTech.full_name || selectedTech.name}
                  </h3>
                  <p className="font-mono text-xs text-[#545851]">
                    {selectedTech.employee_code ?? 'NO-CODE'} · {selectedTech.email}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <AvailabilityBadge availability={selectedTech.availability} />
                    {selectedTech.phone_number && (
                      <span className="font-mono text-xs text-[#545851]">
                        {selectedTech.phone_number}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-editorial text-sm font-bold text-[#0C0D0B]">
                Active Workload Assignments
              </h4>
              {workloadQuery.isLoading ? (
                <div className="space-y-2">
                  <LoadingSkeleton className="h-14" />
                  <LoadingSkeleton className="h-14" />
                </div>
              ) : (workloadQuery.data?.active_tickets ?? []).length === 0 ? (
                <p className="text-xs text-[#545851]">
                  Zero active backlog. This technician is currently available for dispatch.
                </p>
              ) : (
                <div className="divide-y divide-[#EBE7DD] rounded-[4px] border border-[#D8D4C8]">
                  {workloadQuery.data.active_tickets.map((t: any) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between p-3 text-xs"
                    >
                      <div>
                        <Link
                          to={`/tickets/${t.id}`}
                          className="font-mono font-bold text-[#0C0D0B] hover:underline"
                        >
                          {t.ticket_number}
                        </Link>
                        <p className="text-[#545851] truncate max-w-xs">{t.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={t.priority} />
                        <StatusBadge status={t.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Confirm Toggle Dialog */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={
          toggleTarget?.availability === 'inactive'
            ? `Reactivate ${toggleTarget?.full_name || toggleTarget?.name}?`
            : `Deactivate ${toggleTarget?.full_name || toggleTarget?.name}?`
        }
        description={
          toggleTarget?.availability === 'inactive'
            ? 'This technician will become available for work order assignments again.'
            : 'This technician will be marked inactive and excluded from future automated match recommendations.'
        }
        confirmLabel={toggleTarget?.availability === 'inactive' ? 'Reactivate' : 'Deactivate'}
        variant={toggleTarget?.availability === 'inactive' ? 'primary' : 'danger'}
        isLoading={toggleActiveMutation.isPending}
        onConfirm={() => toggleTarget && toggleActiveMutation.mutate(toggleTarget)}
      />
    </div>
  );
}
