import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { knowledgeBaseService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDebounce } from '@/hooks/useDebounce';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { FilterBar } from '@/components/common/FilterBar';
import { SearchInput } from '@/components/common/SearchInput';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { AppTextarea } from '@/components/ui/AppTextarea';
import { CategoryBadge } from '@/components/ui/AppBadge';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/Accordion';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { canManageKnowledgeBase } from '@/utils/workflow';
import type { KnowledgeBaseEntry, MaintenanceCategory } from '@/types';

const kbSchema = z.object({
  title: z.string().trim().min(3, 'Enter reference title.'),
  category: z.enum(['mechanical', 'electrical', 'hydraulic', 'pneumatic', 'unknown']),
  machine_type: z.string().trim().optional(),
  component: z.string().trim().optional(),
  reference_code: z.string().trim().optional(),
  content: z.string().trim().min(10, 'Provide inspection guidance and reference details.'),
  safety_checklist_text: z.string().trim().min(3, 'Provide at least one checklist item (one per line).'),
});

type KbFormValues = z.infer<typeof kbSchema>;

const CATEGORIES: Array<{ value: MaintenanceCategory | 'all'; label: string }> = [
  { value: 'all', label: 'All Categories' },
  { value: 'mechanical', label: 'Mechanical' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'hydraulic', label: 'Hydraulic' },
  { value: 'pneumatic', label: 'Pneumatic' },
  { value: 'unknown', label: 'Unknown / General' },
];

export function KnowledgeBasePage() {
  useDocumentTitle('Knowledge Base');
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = canManageKnowledgeBase(user?.role);

  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingEntry, setEditingEntry] = React.useState<KnowledgeBaseEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<KnowledgeBaseEntry | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const kbQuery = useQuery({
    queryKey: ['knowledge-base', { search: debouncedSearch, category: categoryFilter }],
    queryFn: ({ signal }) =>
      knowledgeBaseService.list(
        { search: debouncedSearch || undefined, category: categoryFilter },
        signal
      ),
  });

  const form = useForm<KbFormValues>({
    resolver: zodResolver(kbSchema),
    defaultValues: {
      title: '',
      category: 'mechanical',
      machine_type: '',
      component: '',
      reference_code: '',
      content: '',
      safety_checklist_text: '',
    },
  });

  const openCreate = () => {
    setEditingEntry(null);
    form.reset({
      title: '',
      category: 'mechanical',
      machine_type: '',
      component: '',
      reference_code: '',
      content: '',
      safety_checklist_text: '',
    });
    setModalOpen(true);
  };

  const openEdit = (entry: KnowledgeBaseEntry) => {
    setEditingEntry(entry);
    const checklistItems = entry.checklist || entry.safety_checklist || [];
    form.reset({
      title: entry.title,
      category: entry.category,
      machine_type: entry.machine_type ?? '',
      component: entry.component ?? '',
      reference_code: entry.reference_code ?? '',
      content: entry.content || entry.summary || '',
      safety_checklist_text: checklistItems.join('\n'),
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (vals: KbFormValues) => {
      const checklist = vals.safety_checklist_text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      const payload = {
        title: vals.title,
        category: vals.category,
        content: vals.content,
        checklist,
        machine_type: vals.machine_type || undefined,
        component: vals.component || undefined,
        reference_code: vals.reference_code || undefined,
        is_active: true,
      };
      return editingEntry
        ? knowledgeBaseService.update(editingEntry.id, payload as any)
        : knowledgeBaseService.create(payload as any);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-base'] });
      setModalOpen(false);
      toast.success(editingEntry ? 'Reference updated.' : 'Reference entry created.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => knowledgeBaseService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-base'] });
      setDeleteTarget(null);
      toast.success('Reference deleted.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const entries = kbQuery.data?.results ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="06 // TECHNICAL REFERENCE LIBRARY"
        title="Knowledge Base"
        description="Standardized diagnostic references, inspection procedures, and safety checklists across maintenance disciplines."
        actions={
          isAdmin && (
            <AppButton type="button" variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Reference
            </AppButton>
          )
        }
      />

      {/* Required Safety Disclaimer */}
      <div
        role="note"
        className="flex items-center gap-3 rounded-[6px] border border-[#E5E7E2] border-l-[3px] border-l-[#1C5D43] bg-white px-4 py-3 text-xs font-medium text-[#111613]"
      >
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#1C5D43]" aria-hidden="true" />
        <span className="font-mono uppercase tracking-wider">
          For use by authorized maintenance personnel only.
        </span>
      </div>

      <FilterBar>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search procedures, components, or diagnostic terms..."
          className="min-w-[240px] flex-1"
        />
        <AppSelect
          label="Discipline"
          value={categoryFilter}
          onValueChange={setCategoryFilter}
          options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
          className="w-48"
        />
      </FilterBar>

      {kbQuery.isLoading ? (
        <div className="space-y-3">
          <LoadingSkeleton className="h-16" />
          <LoadingSkeleton className="h-16" />
          <LoadingSkeleton className="h-16" />
        </div>
      ) : kbQuery.isError ? (
        <ErrorState
          message={normalizeApiError(kbQuery.error).message}
          onRetry={() => kbQuery.refetch()}
        />
      ) : entries.length === 0 ? (
        <EmptyState
          title="No diagnostic references found"
          description="Try another category filter or contact a plant administrator to publish procedures."
          action={
            isAdmin ? (
              <AppButton type="button" variant="primary" size="sm" onClick={openCreate}>
                Create Reference Entry
              </AppButton>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5">
          <Accordion type="multiple">
            {entries.map((entry) => (
              <AccordionItem key={entry.id} value={String(entry.id)}>
                <AccordionTrigger>
                  <div className="flex flex-1 flex-wrap items-center justify-between gap-3 pr-3">
                    <div className="space-y-1 text-left">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.reference_code && (
                          <span className="font-mono text-xs text-[var(--text-muted)]">
                            {entry.reference_code}
                          </span>
                        )}
                        <span className="font-editorial text-base font-semibold text-[var(--text-primary)]">
                          {entry.title}
                        </span>
                      </div>
                      <p className="text-xs font-normal text-[var(--text-muted)]">
                        {[entry.machine_type, entry.component].filter(Boolean).join(' · ') ||
                          'General Plant Reference'}
                      </p>
                    </div>
                    <CategoryBadge category={entry.category} />
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-5 pt-2">
                  <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                    {entry.content || entry.summary}
                  </p>

                  <div className="grid gap-4 md:grid-cols-2">
                    {entry.diagnostic_steps && entry.diagnostic_steps.length > 0 && (
                      <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                        <h4 className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Diagnostic Steps
                        </h4>
                        <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed">
                          {entry.diagnostic_steps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {((entry.checklist && entry.checklist.length > 0) || (entry.safety_checklist && entry.safety_checklist.length > 0)) && (
                      <div className="rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE]/60 p-4">
                        <h4 className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1C5D43]">
                          Standard Safety Checklist
                        </h4>
                        <ul className="space-y-1.5 text-xs leading-relaxed">
                          {((entry.checklist || entry.safety_checklist || []) as string[]).map((item: string, i: number) => (
                            <li key={i} className="flex items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[#1C5D43]"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <AppButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(entry)}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </AppButton>
                      <AppButton
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteTarget(entry)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </AppButton>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}

      {/* Admin Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingEntry ? `Edit Reference: ${editingEntry.title}` : 'New Knowledge Base Entry'}
        size="lg"
        footer={
          <>
            <AppButton type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              form="kb-form"
              variant="primary"
              isLoading={saveMutation.isPending}
            >
              {editingEntry ? 'Save Reference' : 'Publish Reference'}
            </AppButton>
          </>
        }
      >
        <form
          id="kb-form"
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <AppInput
              label="Reference Title"
              required
              error={form.formState.errors.title?.message}
              {...form.register('title')}
            />
            <AppSelect
              label="Category"
              value={form.watch('category')}
              onValueChange={(v) => form.setValue('category', v as MaintenanceCategory)}
              options={CATEGORIES.filter((c) => c.value !== 'all').map((c) => ({
                value: c.value,
                label: c.label,
              }))}
            />
            <AppInput label="Machine Type (Optional)" placeholder="e.g. CNC Mill" {...form.register('machine_type')} />
            <AppInput label="Component (Optional)" placeholder="e.g. Spindle Bearing" {...form.register('component')} />
            <AppInput label="Reference Code (Optional)" placeholder="e.g. KB-MECH-04" {...form.register('reference_code')} />
          </div>

          <AppTextarea
            label="Standard Inspection Guidance & Protocols"
            required
            rows={4}
            error={form.formState.errors.content?.message}
            {...form.register('content')}
          />

          <AppTextarea
            label="Inspection Checklist Action Items (one per line)"
            required
            rows={4}
            error={form.formState.errors.safety_checklist_text?.message}
            {...form.register('safety_checklist_text')}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.title ?? 'Reference'}"?`}
        description="This permanently removes the reference guide from the technical library."
        confirmLabel="Delete Reference"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
