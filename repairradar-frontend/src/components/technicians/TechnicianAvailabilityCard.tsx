import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, PauseCircle, Slash } from 'lucide-react';
import { toast } from 'sonner';
import { techniciansService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { cn, formatDateTime } from '@/lib/utils';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AvailabilityBadge } from '@/components/ui/AppBadge';
import type { TechnicianAvailability } from '@/types';

interface StatusOption {
  value: TechnicianAvailability;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}

const DAILY_STATUS_OPTIONS: StatusOption[] = [
  {
    value: 'available',
    label: 'Active',
    hint: 'Available for NLP dispatch & semantic matching',
    icon: CheckCircle2,
    activeClass: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  },
  {
    value: 'unavailable',
    label: 'Unavailable',
    hint: 'Excluded from NLP search · Lowest dispatch priority',
    icon: Clock,
    activeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
  },
  {
    value: 'inactive',
    label: 'Inactive',
    hint: 'Off shift · Excluded from NLP search & dispatch',
    icon: Slash,
    activeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
  },
];

export function TechnicianAvailabilityCard({
  compact = false,
  layout = 'horizontal',
  className,
}: {
  compact?: boolean;
  layout?: 'horizontal' | 'vertical';
  className?: string;
}) {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const availabilityQuery = useQuery({
    queryKey: ['technician', 'me', 'availability'],
    enabled: user?.role === 'technician',
    queryFn: ({ signal }) => techniciansService.getMyAvailability(signal),
  });

  const currentAvailability: TechnicianAvailability =
    availabilityQuery.data?.availability ?? user?.technician_availability ?? 'available';
  const savedNote = availabilityQuery.data?.status_note ?? user?.technician_status_note ?? '';
  const updatedAt = availabilityQuery.data?.status_updated_at ?? user?.technician_status_updated_at ?? null;

  const [selectedStatus, setSelectedStatus] =
    React.useState<TechnicianAvailability>(currentAvailability);
  const [statusNote, setStatusNote] = React.useState(savedNote);

  React.useEffect(() => {
    setSelectedStatus(currentAvailability);
  }, [currentAvailability]);

  React.useEffect(() => {
    setStatusNote(savedNote);
  }, [savedNote]);

  const updateMutation = useMutation({
    mutationFn: (payload: { availability: TechnicianAvailability; status_note?: string }) =>
      techniciansService.updateMyAvailability(payload),
    onSuccess: async (updated) => {
      queryClient.setQueryData(['technician', 'me', 'availability'], updated);
      queryClient.invalidateQueries({ queryKey: ['technicians'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['ticket'] });
      queryClient.invalidateQueries({ queryKey: ['supervisor-activity'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await refreshUser();
      const label =
        DAILY_STATUS_OPTIONS.find((opt) => opt.value === updated.availability)?.label ??
        updated.availability;
      toast.success(`Daily work status updated to ${label} and logged for Admin & Supervisors.`);
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  if (user?.role !== 'technician') {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({
      availability: selectedStatus,
      status_note: statusNote.trim(),
    });
  };

  const hasChanges =
    selectedStatus !== currentAvailability || statusNote.trim() !== savedNote.trim();

  return (
    <section
      className={cn(
        'flex flex-col justify-between space-y-4 rounded-[12px] border border-[#EEEEEE] bg-white p-5 shadow-[0_2px_8px_rgba(0,0,0,0.025)]',
        compact && 'p-5',
        className
      )}
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] font-semibold text-[#1A1A1A]">
              Daily Work Availability Status
            </h2>
            <AvailabilityBadge availability={currentAvailability} />
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#8E8E93]">
            Set your status each workday. Unavailable or Inactive excludes you from NLP semantic search priority and logs for Admin.
          </p>
        </div>
        {updatedAt && layout === 'horizontal' && (
          <span className="shrink-0 font-mono text-[10px] text-[#8E8E93]">
            Updated: {formatDateTime(updatedAt)}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div
          role="radiogroup"
          aria-label="Daily work status"
          className={cn(
            'grid gap-2',
            layout === 'vertical' ? 'grid-cols-1' : 'sm:grid-cols-3'
          )}
        >
          {DAILY_STATUS_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = selectedStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-label={opt.label}
                aria-checked={isSelected}
                onClick={() => setSelectedStatus(opt.value)}
                className={cn(
                  'flex items-start gap-2.5 rounded-[8px] border px-3 py-2.5 text-left transition-colors cursor-pointer',
                  isSelected
                    ? opt.activeClass
                    : 'border-[#EAEAEA] bg-[#FAFAFB] text-[#525252] hover:bg-[#F3F3F5]'
                )}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-xs font-semibold leading-tight">{opt.label}</span>
                  <span className="mt-0.5 block text-[11px] opacity-85 leading-snug">
                    {opt.hint}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {currentAvailability !== 'available' && currentAvailability !== 'on_job' && (
          <div className="flex items-center gap-2 rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] px-3 py-2 text-[11px] text-[#374151]">
            <PauseCircle className="h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
            <span>
              Currently marked <strong>{currentAvailability}</strong>. Excluded from automated NLP job matching until set back to Active.
            </span>
          </div>
        )}

        <div
          className={cn(
            'flex gap-2.5',
            layout === 'vertical' ? 'flex-col' : 'flex-col sm:flex-row sm:items-end'
          )}
        >
          <div className="flex-1">
            <AppInput
              label="Status Reason / Shift Note (Optional)"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="e.g. Off shift today, medical leave, or ready on Bay B"
              maxLength={255}
            />
          </div>
          <AppButton
            type="submit"
            variant="primary"
            size="sm"
            disabled={!hasChanges && !updateMutation.isPending}
            isLoading={updateMutation.isPending}
            className={cn(
              'shrink-0 bg-[#212121] text-white hover:bg-[#363636]',
              layout === 'vertical' && 'w-full h-9'
            )}
          >
            Update Daily Status
          </AppButton>
        </div>
      </form>
    </section>
  );
}
