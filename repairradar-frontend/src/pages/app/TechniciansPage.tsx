import * as React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, History, Plus, Power, Tags, Trash2, UserPlus, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { techniciansService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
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
import { cn } from '@/lib/utils';
import type { Skill, Technician } from '@/types';

const SKILL_CATEGORIES = [
  { value: 'Mechanical', label: 'Mechanical' },
  { value: 'Electrical', label: 'Electrical' },
  { value: 'Hydraulic', label: 'Hydraulic' },
  { value: 'Pneumatic', label: 'Pneumatic' },
  { value: 'Automation', label: 'Automation & PLC' },
  { value: 'General', label: 'General Maintenance' },
];

const technicianSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter technician full name.'),
  email: z.string().trim().email('Enter valid work email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').optional().or(z.literal('')),
  employee_code: z.string().trim().optional(),
  phone_number: z.string().trim().optional(),
  years_of_experience: z.number().min(0),
  service_area: z.string().trim().optional(),
  expertise_description: z.string().trim().optional(),
  availability: z.enum(['available', 'on_job', 'leave', 'inactive', 'busy', 'off_duty', 'unavailable']),
  selected_skills: z.array(z.number()),
});

type TechnicianFormValues = z.infer<typeof technicianSchema>;

export function TechniciansPage() {
  useDocumentTitle('Technician Roster Management');
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();

  const [search, setSearch] = React.useState('');
  const [availabilityFilter, setAvailabilityFilter] = React.useState('all');

  const [techModalOpen, setTechModalOpen] = React.useState(false);
  const [editingTech, setEditingTech] = React.useState<Technician | null>(null);
  const [selectedTech, setSelectedTech] = React.useState<Technician | null>(null);
  const [toggleTarget, setToggleTarget] = React.useState<Technician | null>(null);

  const [skillsModalOpen, setSkillsModalOpen] = React.useState(false);
  const [skillsEditTech, setSkillsEditTech] = React.useState<Technician | null>(null);
  const [supSkillIds, setSupSkillIds] = React.useState<number[]>([]);
  const [supExpertise, setSupExpertise] = React.useState('');

  const [manualSkillName, setManualSkillName] = React.useState('');
  const [manualSkillCategory, setManualSkillCategory] = React.useState('Mechanical');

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

  const createSkillMutation = useMutation({
    mutationFn: (payload: { name: string; category?: string }) =>
      techniciansService.createSkill(payload),
    onSuccess: (createdSkill: Skill) => {
      queryClient.invalidateQueries({ queryKey: ['technicians', 'skills'] });
      setManualSkillName('');
      if (techModalOpen) {
        const current = techForm.getValues('selected_skills') || [];
        if (!current.includes(createdSkill.id)) {
          techForm.setValue('selected_skills', [...current, createdSkill.id]);
        }
      }
      if (skillsEditTech && !supSkillIds.includes(createdSkill.id)) {
        setSupSkillIds((prev) => [...prev, createdSkill.id]);
      }
      toast.success(`Skill "${createdSkill.name}" added and available for assignment.`);
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const deleteSkillMutation = useMutation({
    mutationFn: (skillId: number) => techniciansService.deleteSkill(skillId),
    onSuccess: (_res, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['technicians', 'skills'] });
      queryClient.invalidateQueries({ queryKey: ['technicians'] });
      const current = techForm.getValues('selected_skills') || [];
      techForm.setValue(
        'selected_skills',
        current.filter((id) => id !== deletedId)
      );
      setSupSkillIds((prev) => prev.filter((id) => id !== deletedId));
      toast.success('Custom skill removed.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const updateSkillsMutation = useMutation({
    mutationFn: () =>
      techniciansService.updateSkills(skillsEditTech!.id, {
        skill_ids: supSkillIds,
        expertise_description: supExpertise,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['technicians'] });
      setSkillsEditTech(null);
      toast.success('Technician skill specializations updated.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const handleAddManualSkill = () => {
    const trimmed = manualSkillName.trim();
    if (trimmed.length < 2) {
      toast.error('Enter a skill name (at least 2 characters).');
      return;
    }
    createSkillMutation.mutate({
      name: trimmed,
      category: manualSkillCategory,
    });
  };

  const openEditSkillsOnly = (tech: Technician) => {
    const existingSkillIds: number[] = Array.isArray(tech.skills)
      ? tech.skills.map((s: any) => (typeof s === 'object' ? s.id : Number(s))).filter(Boolean)
      : [];
    setSupSkillIds(existingSkillIds);
    setSupExpertise(tech.expertise_description || '');
    setSkillsEditTech(tech);
  };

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
              <span className="block text-sm font-semibold text-[#1A1A1A]">{displayName}</span>
              <span className="font-mono text-[11px] text-[#737373]">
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
            <p className="truncate text-xs font-semibold text-[#1A1A1A]">{skillsText || 'General'}</p>
            <p className="truncate text-[11px] text-[#737373]">
              {t.expertise_description || t.service_area || 'Plant Floor'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'availability',
      header: 'Availability',
      render: (t) => (
        <div className="space-y-1">
          <AvailabilityBadge availability={t.availability} />
          {t.status_note && (
            <p className="max-w-[180px] truncate text-[11px] text-[#737373]" title={t.status_note}>
              {t.status_note}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'active_tickets_count',
      header: 'Active Workload',
      render: (t) => (
        <span className="font-mono text-xs font-semibold text-[#1A1A1A]">
          {t.active_tickets_count ?? t.active_ticket_count ?? 0} active tickets
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (t) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {isAdmin ? (
            <>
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
                className="text-[#8E8E93] hover:text-[#1A1A1A]"
              >
                <Power className="h-3.5 w-3.5" aria-hidden="true" />
              </AppButton>
            </>
          ) : (
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openEditSkillsOnly(t)}
            >
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Skills</span>
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Technician Directory"
        description={
          isAdmin
            ? 'Internal technician accounts, skill certifications, and custom plant skills provisioned by your Plant Admin.'
            : 'Internal technician roster, shift availability, and company skill specializations.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSkillsModalOpen(true)}
            >
              <Tags className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manage Skills</span>
            </AppButton>
            {isAdmin && (
              <>
                <AppButton asChild variant="outline" size="sm">
                  <Link to="/supervisor-activity?action=technician_status_changed">
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    Status Audit Log
                  </Link>
                </AppButton>
                <AppButton
                  type="button"
                  variant="primary"
                  onClick={openCreateTech}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Provision Technician
                </AppButton>
              </>
            )}
          </div>
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => setSearch(v)}
          placeholder="Search by name, email, or employee code..."
          className="w-full min-w-0 sm:min-w-[220px] sm:flex-1"
        />
        <AppSelect
          label="Availability Status"
          value={availabilityFilter}
          onValueChange={(v) => setAvailabilityFilter(v)}
          options={[
            { value: 'all', label: 'All Availability' },
            { value: 'available', label: 'Available' },
            { value: 'on_job', label: 'On Job' },
            { value: 'unavailable', label: 'Unavailable' },
            { value: 'leave', label: 'On Leave' },
            { value: 'inactive', label: 'Inactive' },
          ]}
          className="w-full sm:w-48"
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
        mobileRender={(t) => {
          const displayName = t.full_name || t.name || `Technician #${t.id}`;
          const skillsText = Array.isArray(t.skills)
            ? t.skills.map((s: any) => (typeof s === 'object' ? s.name : s)).join(' · ')
            : '-';
          return (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={displayName} />
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#1A1A1A]">
                      {displayName}
                    </span>
                    <span className="block truncate font-mono text-[11px] text-[#737373]">
                      {t.employee_code ? `${t.employee_code} · ` : ''}
                      {t.email}
                    </span>
                  </div>
                </div>
                <div className="shrink-0">
                  <AvailabilityBadge availability={t.availability} />
                </div>
              </div>
              <div className="space-y-0.5 text-xs">
                <p className="font-medium text-[#1A1A1A]">{skillsText || 'General'}</p>
                <p className="text-[11px] text-[#737373]">
                  {t.expertise_description || t.service_area || 'Plant Floor'}
                </p>
              </div>
              <div
                className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F3F3F5]"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="font-mono text-xs font-semibold text-[#1A1A1A]">
                  {t.active_tickets_count ?? t.active_ticket_count ?? 0} active tickets
                </span>
                <div className="flex items-center gap-1.5">
                  {isAdmin ? (
                    <>
                      <AppButton
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Edit ${displayName}`}
                        onClick={() => openEditTech(t)}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </AppButton>
                      <AppButton
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Toggle active for ${displayName}`}
                        onClick={() => setToggleTarget(t)}
                        className="text-[#8E8E93] hover:text-[#1A1A1A]"
                      >
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      </AppButton>
                    </>
                  ) : (
                    <AppButton
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditSkillsOnly(t)}
                    >
                      <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit Skills</span>
                    </AppButton>
                  )}
                </div>
              </div>
            </div>
          );
        }}
        emptyTitle="No technicians found"
        emptyDescription="Provision a new technician account to assign work orders."
        emptyAction={
          <AppButton
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateTech}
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
              {...techForm.register('years_of_experience', {
                setValueAs: (v) => (v === '' || v === null || Number.isNaN(Number(v)) ? 0 : Number(v)),
              })}
            />
            <AppSelect
              label="Availability Status"
              value={techForm.watch('availability')}
              onValueChange={(val) => techForm.setValue('availability', val as any)}
              options={[
                { value: 'available', label: 'Available' },
                { value: 'on_job', label: 'On Job' },
                { value: 'unavailable', label: 'Unavailable' },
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

          {/* Skill Checkbox Selection + Manual Skill Entry */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-[#1D1D1F]">
                Certified Skill Specializations
              </label>
              <span className="text-[11px] text-[#6E6E73] tabular-nums">
                {(techForm.watch('selected_skills') || []).length} selected · {availableSkills.length} available
              </span>
            </div>

            {skillsQuery.isLoading ? (
              <LoadingSkeleton className="h-20" />
            ) : availableSkills.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[#D1D5DB] bg-[#F8FAFC] px-3.5 py-3 text-xs text-[#6E6E73]">
                No plant skills registered yet. Add a custom skill below to attach it to this technician.
              </div>
            ) : (
              <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] p-3 sm:grid-cols-2">
                {availableSkills.map((skill) => {
                  const selectedList = techForm.watch('selected_skills') || [];
                  const isChecked = selectedList.includes(skill.id);
                  return (
                    <label
                      key={skill.id}
                      className={cn(
                        'flex cursor-pointer items-center justify-between gap-2 rounded-[6px] border px-2.5 py-2 text-xs transition-colors',
                        isChecked
                          ? 'border-[#1D1D1F] bg-white font-medium text-[#1D1D1F]'
                          : 'border-transparent bg-white/70 text-[#3F3F46] hover:border-[#E5E7EB] hover:bg-white'
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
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
                          className="rounded border-[#D1D5DB] text-[#1D1D1F] focus:ring-[#1D1D1F]"
                        />
                        <span className="truncate">{skill.name}</span>
                      </span>
                      {skill.category && (
                        <span className="shrink-0 rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] text-[#6E6E73]">
                          {skill.category}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}

            {/* Inline Manual Skill Creation */}
            <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
              <p className="mb-2 text-[11px] font-semibold text-[#3F3F46]">
                Add Manual / Custom Skill
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={manualSkillName}
                  onChange={(e) => setManualSkillName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddManualSkill();
                    }
                  }}
                  placeholder="e.g. Fanuc CNC Axis Alignment"
                  aria-label="New manual skill name"
                  className="h-9 flex-1 rounded-[7px] border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] placeholder:text-[#8E8E93] focus:border-[#1D1D1F] focus:outline-none"
                />
                <div className="w-full sm:w-40">
                  <AppSelect
                    ariaLabel="Manual skill category"
                    value={manualSkillCategory}
                    onValueChange={setManualSkillCategory}
                    options={SKILL_CATEGORIES}
                  />
                </div>
                <AppButton
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={createSkillMutation.isPending}
                  onClick={handleAddManualSkill}
                  className="h-9 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Skill</span>
                </AppButton>
              </div>
            </div>
          </div>

          <AppTextarea
            label="Technical Expertise Description (Semantic Matching)"
            rows={3}
            placeholder="Describe technical strengths, machine models serviced, and diagnostic certifications. The matching engine compares this against fault descriptions."
            {...techForm.register('expertise_description')}
          />

          <div className="flex justify-end gap-2 border-t border-[#EEEEEE] pt-4">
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
            <div className="rounded-[10px] border border-[#EEEEEE] bg-[#F7F7F8] p-4">
              <div className="flex items-center gap-3">
                <Avatar name={selectedTech.full_name || selectedTech.name} size="lg" />
                <div>
                  <h3 className="text-base font-semibold text-[#1A1A1A]">
                    {selectedTech.full_name || selectedTech.name}
                  </h3>
                  <p className="font-mono text-xs text-[#737373]">
                    {selectedTech.employee_code ?? 'NO-CODE'} · {selectedTech.email}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <AvailabilityBadge availability={selectedTech.availability} />
                    {selectedTech.phone_number && (
                      <span className="font-mono text-xs text-[#737373]">
                        {selectedTech.phone_number}
                      </span>
                    )}
                  </div>
                  {selectedTech.status_note && (
                    <p className="mt-1.5 text-xs text-[#737373]">
                      Status note: <span className="font-medium text-[#1A1A1A]">{selectedTech.status_note}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-[#1A1A1A]">
                Active Workload Assignments
              </h4>
              {workloadQuery.isLoading ? (
                <div className="space-y-2">
                  <LoadingSkeleton className="h-14" />
                  <LoadingSkeleton className="h-14" />
                </div>
              ) : (workloadQuery.data?.active_tickets ?? []).length === 0 ? (
                <p className="text-xs text-[#737373]">
                  Zero active backlog. This technician is currently available for dispatch.
                </p>
              ) : (
                <div className="divide-y divide-[#F3F3F5] rounded-[10px] border border-[#EEEEEE]">
                  {workloadQuery.data.active_tickets.map((t: any) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between p-3 text-xs"
                    >
                      <div>
                        <Link
                          to={`/tickets/${t.id}`}
                          className="font-mono font-semibold text-[#1A1A1A] hover:underline"
                        >
                          {t.ticket_number}
                        </Link>
                        <p className="text-[#737373] truncate max-w-xs">{t.title}</p>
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

      {/* Supervisor / Admin: Edit Technician Skills Modal */}
      <Modal
        open={Boolean(skillsEditTech)}
        onOpenChange={(open) => !open && setSkillsEditTech(null)}
        title={`Skill Specializations: ${skillsEditTech?.full_name || skillsEditTech?.name || ''}`}
        description="Assign existing competencies or add manual skills for semantic fault matching."
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1D1D1F]">
              Certified Skills ({supSkillIds.length} selected)
            </span>
          </div>
          {availableSkills.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[#D1D5DB] bg-[#F8FAFC] px-3.5 py-3 text-xs text-[#6E6E73]">
              No plant skills registered yet. Add one below.
            </div>
          ) : (
            <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] p-3 sm:grid-cols-2">
              {availableSkills.map((skill) => {
                const checked = supSkillIds.includes(skill.id);
                return (
                  <label
                    key={skill.id}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-2 rounded-[6px] border px-2.5 py-2 text-xs',
                      checked
                        ? 'border-[#1D1D1F] bg-white font-medium text-[#1D1D1F]'
                        : 'border-transparent bg-white/70 text-[#3F3F46] hover:border-[#E5E7EB]'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSupSkillIds((prev) => [...prev, skill.id]);
                          } else {
                            setSupSkillIds((prev) => prev.filter((id) => id !== skill.id));
                          }
                        }}
                        className="rounded border-[#D1D5DB] text-[#1D1D1F]"
                      />
                      <span className="truncate">{skill.name}</span>
                    </span>
                    {skill.category && (
                      <span className="shrink-0 rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] text-[#6E6E73]">
                        {skill.category}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
            <p className="mb-2 text-[11px] font-semibold text-[#3F3F46]">Add Manual / Custom Skill</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={manualSkillName}
                onChange={(e) => setManualSkillName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddManualSkill();
                  }
                }}
                placeholder="e.g. Hydraulic Servo Valve Calibration"
                aria-label="New custom skill name"
                className="h-9 flex-1 rounded-[7px] border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] placeholder:text-[#8E8E93] focus:border-[#1D1D1F] focus:outline-none"
              />
              <div className="w-full sm:w-40">
                <AppSelect
                  ariaLabel="Custom skill category"
                  value={manualSkillCategory}
                  onValueChange={setManualSkillCategory}
                  options={SKILL_CATEGORIES}
                />
              </div>
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                isLoading={createSkillMutation.isPending}
                onClick={handleAddManualSkill}
                className="h-9 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Skill</span>
              </AppButton>
            </div>
          </div>

          <AppTextarea
            label="Technical Expertise Description"
            rows={3}
            value={supExpertise}
            onChange={(e) => setSupExpertise(e.target.value)}
            placeholder="Describe machines serviced and diagnostic certifications..."
          />

          <div className="flex justify-end gap-2 border-t border-[#EEEEEE] pt-4">
            <AppButton type="button" variant="outline" onClick={() => setSkillsEditTech(null)}>
              Cancel
            </AppButton>
            <AppButton
              type="button"
              variant="primary"
              isLoading={updateSkillsMutation.isPending}
              onClick={() => updateSkillsMutation.mutate()}
            >
              Save Skills
            </AppButton>
          </div>
        </div>
      </Modal>

      {/* Admin & Supervisor: Manual Skills Directory Modal */}
      <Modal
        open={skillsModalOpen}
        onOpenChange={setSkillsModalOpen}
        title="Plant & Custom Skill Directory"
        description="Add custom skill specializations for your organization. Both Admins and Supervisors can use these skills when dispatching technicians."
        size="lg"
      >
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
            <p className="mb-2 text-xs font-semibold text-[#1D1D1F]">
              Create Custom Manual Skill
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={manualSkillName}
                onChange={(e) => setManualSkillName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddManualSkill();
                  }
                }}
                placeholder="Enter skill name (e.g. Robotics PLC Wiring)"
                aria-label="Skill name"
                className="h-9 flex-1 rounded-[7px] border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] placeholder:text-[#8E8E93] focus:border-[#1D1D1F] focus:outline-none"
              />
              <div className="w-full sm:w-44">
                <AppSelect
                  ariaLabel="Skill discipline category"
                  value={manualSkillCategory}
                  onValueChange={setManualSkillCategory}
                  options={SKILL_CATEGORIES}
                />
              </div>
              <AppButton
                type="button"
                variant="primary"
                size="sm"
                isLoading={createSkillMutation.isPending}
                onClick={handleAddManualSkill}
                className="h-9 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Skill</span>
              </AppButton>
            </div>
          </div>

          <div className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto rounded-[8px] border border-[#E5E7EB] bg-white">
            {availableSkills.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#6E6E73]">
                No skills defined yet. Use the form above to add your first plant skill.
              </div>
            ) : (
              availableSkills.map((skill) => (
                <div
                  key={skill.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#1D1D1F]">{skill.name}</span>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#6E6E73]">
                      <span>{skill.category || 'General'}</span>
                      <span>·</span>
                      <span>{skill.is_custom ? 'Company Custom' : 'Standard Plant Skill'}</span>
                    </div>
                  </div>
                  {skill.is_custom ? (
                    <AppButton
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete custom skill ${skill.name}`}
                      disabled={deleteSkillMutation.isPending}
                      onClick={() => deleteSkillMutation.mutate(skill.id)}
                      className="h-8 w-8 text-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </AppButton>
                  ) : (
                    <span className="rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[10px] font-medium text-[#6E6E73]">
                      Standard
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
