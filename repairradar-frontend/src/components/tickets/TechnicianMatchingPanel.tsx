import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Sparkles, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { ticketsService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { AvailabilityBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import type { TechnicianAvailability, Ticket } from '@/types';

export function TechnicianMatchingPanel({
  ticket,
  canAssign,
}: {
  ticket: Ticket;
  canAssign: boolean;
}) {
  const queryClient = useQueryClient();
  const [assignmentNote, setAssignmentNote] = React.useState('');

  const matchesQuery = useQuery({
    queryKey: ['ticket', ticket.id, 'matches'],
    enabled: canAssign,
    queryFn: ({ signal }) => ticketsService.getTechnicianMatches(ticket.id, signal),
  });

  const assignMutation = useMutation({
    mutationFn: (technicianId: string | number) =>
      ticketsService.assignTechnician(ticket.id, {
        technician_id: technicianId,
        note: assignmentNote.trim() || undefined,
      }),
    onSuccess: (updatedTicket) => {
      setAssignmentNote('');
      queryClient.setQueryData(['ticket', String(ticket.id)], updatedTicket);
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['ticket', ticket.id, 'matches'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      const techName =
        updatedTicket.assigned_technician_name ||
        updatedTicket.assigned_technician?.full_name ||
        'technician';
      toast.success(`Ticket assigned to ${techName}.`);
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  const assignedTechName =
    ticket.assigned_technician_name ||
    ticket.assigned_technician?.full_name ||
    (ticket.assigned_technician ? `Technician #${ticket.assigned_technician}` : null);

  if (!canAssign) {
    return assignedTechName ? (
      <div className="flex items-center justify-between gap-4 rounded-[4px] border border-[#D8D4C8] bg-[#F5F3EC] p-3.5">
        <div className="flex items-center gap-3">
          <Avatar name={assignedTechName} />
          <div>
            <p className="text-sm font-semibold text-[#0C0D0B]">{assignedTechName}</p>
            <p className="text-xs text-[#545851]">
              Assigned Internal Technician
            </p>
          </div>
        </div>
        {ticket.assigned_technician?.availability && (
          <AvailabilityBadge availability={ticket.assigned_technician.availability} />
        )}
      </div>
    ) : (
      <EmptyState
        title="No technician assigned yet"
        description="A plant supervisor or administrator assigns an internal technician after reviewing triage details."
      />
    );
  }

  const assignedTechId =
    ticket.assigned_technician_id ??
    (typeof ticket.assigned_technician === 'object' ? ticket.assigned_technician?.id : ticket.assigned_technician);

  return (
    <div className="space-y-4">
      {assignedTechName && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#CC8D00] bg-[#FFF8EB] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <Avatar name={assignedTechName} size="sm" />
            <div>
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#996A00]">
                Currently Assigned
              </span>
              <span className="text-xs font-bold text-[#0C0D0B]">
                {assignedTechName}
              </span>
            </div>
          </div>
          {ticket.assigned_technician?.availability && (
            <AvailabilityBadge availability={ticket.assigned_technician.availability} />
          )}
        </div>
      )}

      <AppInput
        label="Assignment Note / Work Order Briefing (Optional)"
        value={assignmentNote}
        onChange={(e) => setAssignmentNote(e.target.value)}
        placeholder="e.g. Ensure Lockout/Tagout (LOTO) protocol before disassembling spindle shroud."
      />

      {matchesQuery.isLoading ? (
        <div className="space-y-3">
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
        </div>
      ) : matchesQuery.isError ? (
        <ErrorState
          title="Could not load technician recommendations"
          message={normalizeApiError(matchesQuery.error).message}
          onRetry={() => matchesQuery.refetch()}
        />
      ) : (matchesQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          title="No technician matches found"
          description="Ensure active technician profiles exist in the factory registry."
        />
      ) : (
        <div className="space-y-3">
          {matchesQuery.data?.map((match) => {
            const isCurrentlyAssigned = String(assignedTechId ?? '') === String(match.technician_id);
            const displayName = match.full_name || match.name || `Technician #${match.technician_id}`;
            const skillsList = [
              ...(match.matched_skills || match.skills || []),
              ...(match.matched_machine_expertise || match.machine_expertise || []),
            ];
            const reasonsList = match.reasons || match.explanation || [];

            return (
              <div
                key={match.technician_id}
                className={cn(
                  'rounded-[4px] border p-3.5 transition-colors',
                  match.recommended
                    ? 'border-[#FFB000] bg-[#FFFDF9]'
                    : 'border-[#D8D4C8] bg-white'
                )}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-2.5">
                    <Avatar name={displayName} size="sm" />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#545851]">
                          #{match.rank}
                        </span>
                        <h4 className="text-sm font-bold text-[#0C0D0B]">
                          {displayName}
                        </h4>
                        {match.recommended && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#FFF8EB] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#996A00] border border-[#CC8D00]">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Recommended Match
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <AvailabilityBadge availability={(match.availability as TechnicianAvailability) || 'available'} />
                        <span className="text-[#545851]">
                          {match.active_ticket_count ?? match.current_active_tickets ?? 0} active tickets
                        </span>
                        <span className="font-mono font-bold text-[#0C0D0B]">
                          Match Score: {match.match_score}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isCurrentlyAssigned ? (
                      <AppButton type="button" variant="outline" size="sm" disabled className="text-[#15803D] border-[#15803D]/40">
                        <Check className="h-3.5 w-3.5 mr-1 text-[#15803D]" aria-hidden="true" />
                        Assigned
                      </AppButton>
                    ) : (
                      <AppButton
                        type="button"
                        variant={match.recommended ? 'primary' : 'outline'}
                        size="sm"
                        className={match.recommended ? 'bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]' : ''}
                        isLoading={
                          assignMutation.isPending &&
                          assignMutation.variables === match.technician_id
                        }
                        onClick={() => assignMutation.mutate(match.technician_id)}
                      >
                        <UserCheck className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                        {assignedTechName ? 'Reassign' : 'Assign'}
                      </AppButton>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 space-y-1 border-t border-[#EBE7DD] pt-2.5 text-[11px] text-[#545851]">
                  {skillsList.length > 0 && (
                    <p>
                      <span className="font-semibold text-[#0C0D0B]">Matched Competencies:</span>{' '}
                      {skillsList.join(' · ')}
                    </p>
                  )}
                  {reasonsList.length > 0 && (
                    <ul className="space-y-0.5">
                      {reasonsList.map((line, idx) => (
                        <li key={idx} className="flex items-start gap-1">
                          <span className="text-[#FFB000] font-bold">•</span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
