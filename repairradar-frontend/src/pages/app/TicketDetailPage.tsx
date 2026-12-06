import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardEdit,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  MessageSquarePlus,
  Save,
  ShieldCheck,
  ListChecks,
} from 'lucide-react';
import { toast } from 'sonner';
import { ticketsService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { ImageGallery } from '@/components/common/ImageGallery';
import { Timeline } from '@/components/common/Timeline';
import { TechnicianMatchingPanel } from '@/components/tickets/TechnicianMatchingPanel';
import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { AppTextarea } from '@/components/ui/AppTextarea';
import { CategoryBadge, PriorityBadge, StatusBadge } from '@/components/ui/AppBadge';
import { cn, formatDateTime } from '@/lib/utils';
import { openPrintableTicketAuditReport, triggerBlobDownload } from '@/utils/exportReport';
import {
  canAssignTechnician,
  getAllowedTransitions,
  TICKET_STATUS_META,
  TICKET_WORKFLOW_ORDER,
} from '@/utils/workflow';
import type { MaintenanceCategory, TicketPriority, TicketStatus } from '@/types';

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const ticketQuery = useQuery({
    queryKey: ['ticket', id],
    enabled: Boolean(id),
    queryFn: ({ signal }) => ticketsService.getById(id!, signal),
  });

  const ticket = ticketQuery.data;
  useDocumentTitle(ticket ? `${ticket.ticket_number} Work Order` : 'Work Order Dossier');

  const [editingTriage, setEditingTriage] = React.useState(false);
  const [category, setCategory] = React.useState<MaintenanceCategory>('unknown');
  const [priority, setPriority] = React.useState<TicketPriority>('medium');

  const [noteContent, setNoteContent] = React.useState('');
  const [transitionNote, setTransitionNote] = React.useState('');
  const [resolutionText, setResolutionText] = React.useState('');
  const [closureDialogOpen, setClosureDialogOpen] = React.useState(false);
  const [closureNote, setClosureNote] = React.useState('');
  const [auditDownloadMode, setAuditDownloadMode] = React.useState<'pdf' | 'xlsx' | 'csv' | null>(null);

  React.useEffect(() => {
    if (!ticket) return;
    setCategory(ticket.category);
    setPriority(ticket.priority);
    setResolutionText(ticket.resolution_note || ticket.resolution_notes || '');
  }, [ticket]);

  const canEditTriage = user?.role === 'supervisor' || user?.role === 'admin';
  const canAssign = canAssignTechnician(user?.role);

  const updateFieldsMutation = useMutation({
    mutationFn: () =>
      ticketsService.updateFields(id!, {
        category,
        priority,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['ticket', id], updated);
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      setEditingTriage(false);
      toast.success('Work order category and priority updated.');
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  const transitionMutation = useMutation({
    mutationFn: (nextStatus: TicketStatus) => {
      if (nextStatus === 'resolved' && !resolutionText.trim()) {
        throw new Error('Please enter resolution notes detailing corrective action before marking Resolved.');
      }
      return ticketsService.transitionStatus(id!, {
        status: nextStatus,
        note: transitionNote.trim() || undefined,
        resolution_note:
          nextStatus === 'resolved' ? resolutionText.trim() : undefined,
      });
    },
    onSuccess: (updated) => {
      setTransitionNote('');
      queryClient.setQueryData(['ticket', id], updated);
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success(
        `Ticket status updated to ${TICKET_STATUS_META[updated.status]?.label ?? updated.status}.`
      );
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () => {
      if (!noteContent.trim()) {
        throw new Error('Enter note text before submitting.');
      }
      return ticketsService.addNote(id!, {
        note: noteContent.trim(),
      });
    },
    onSuccess: () => {
      setNoteContent('');
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Work order note recorded.');
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  const closeTicketMutation = useMutation({
    mutationFn: () => {
      if (!closureNote.trim()) {
        throw new Error('Please enter a sign-off remark or closure note before closing the work order.');
      }
      return ticketsService.closeTicket(id!, {
        note: closureNote.trim(),
      });
    },
    onSuccess: (updated) => {
      setClosureDialogOpen(false);
      setClosureNote('');
      queryClient.setQueryData(['ticket', id], updated);
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success(`Work order ${updated.ticket_number} formally closed and archived.`);
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  if (ticketQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (ticketQuery.isError || !ticket) {
    return (
      <div className="space-y-6">
        <Link
          to="/tickets"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#737373] hover:text-[#1A1A1A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Work Orders
        </Link>
        <ErrorState
          message={
            ticketQuery.isError
              ? normalizeApiError(ticketQuery.error).message
              : 'Work order could not be retrieved.'
          }
          onRetry={() => ticketQuery.refetch()}
        />
      </div>
    );
  }

  const allowedTransitions = getAllowedTransitions(ticket.status, user?.role);
  const currentStepIdx = TICKET_WORKFLOW_ORDER.indexOf(ticket.status);
  const primaryTransition: TicketStatus | undefined =
    allowedTransitions.find((st) => st === 'in_progress') ??
    (ticket.status === 'resolved' ? allowedTransitions.find((st) => st === 'closed') : undefined);

  const handleTransitionAction = (nextStatus: TicketStatus) => {
    if (nextStatus === 'closed') {
      setClosureDialogOpen(true);
      return;
    }
    transitionMutation.mutate(nextStatus);
  };

  const handleDownloadAuditPdf = async () => {
    if (!ticket || auditDownloadMode) return;
    setAuditDownloadMode('pdf');
    try {
      const bundle = await ticketsService.getAuditReport(ticket.id);
      openPrintableTicketAuditReport(bundle);
      toast.success(`Audit dossier generated for ${ticket.ticket_number}.`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setAuditDownloadMode(null);
    }
  };

  const handleDownloadAuditExcel = async () => {
    if (!ticket || auditDownloadMode) return;
    setAuditDownloadMode('xlsx');
    try {
      const blob = await ticketsService.exportAuditReportExcel(ticket.id);
      const safeNum = ticket.ticket_number.replace(/[^a-zA-Z0-9_-]+/g, '_') || `ticket_${ticket.id}`;
      triggerBlobDownload(blob, `${safeNum}_audit_report.xlsx`);
      toast.success(`Formatted Excel audit report (.xlsx) downloaded for ${ticket.ticket_number}.`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setAuditDownloadMode(null);
    }
  };

  const handleDownloadAuditCsv = async () => {
    if (!ticket || auditDownloadMode) return;
    setAuditDownloadMode('csv');
    try {
      const blob = await ticketsService.exportAuditReportCsv(ticket.id);
      const safeNum = ticket.ticket_number.replace(/[^a-zA-Z0-9_-]+/g, '_') || `ticket_${ticket.id}`;
      triggerBlobDownload(blob, `${safeNum}_audit_report.csv`);
      toast.success(`CSV audit log downloaded for ${ticket.ticket_number}.`);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setAuditDownloadMode(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-[#737373]">
          <Link to="/tickets" className="inline-flex items-center gap-1 hover:text-[#1A1A1A]">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Work Orders
          </Link>
          <span>/</span>
          <span className="font-mono font-semibold text-[#1A1A1A]">{ticket.ticket_number}</span>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#1A1A1A]">
              {ticket.title || ticket.summary || `${ticket.machine_name} Maintenance Ticket`}
            </h1>
            <p className="mt-1 text-xs text-[#737373]">
              Machine: <strong className="text-[#1A1A1A]">{ticket.machine_name}</strong>
              {ticket.machine_location ? ` · Location: ${ticket.machine_location}` : ''}
              {ticket.created_at ? ` · Logged: ${formatDateTime(ticket.created_at)}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PriorityBadge priority={ticket.priority} />
            <StatusBadge status={ticket.status} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <AppButton
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={auditDownloadMode !== null}
                  isLoading={auditDownloadMode !== null}
                  loadingText="Preparing..."
                  aria-label="Download audit report"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Audit Report</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#8E8E93]" aria-hidden="true" />
                </AppButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem onSelect={handleDownloadAuditPdf}>
                  <FileText className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
                  <span>Print / Save PDF Audit</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleDownloadAuditExcel}>
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  <span>Download Excel Audit (.xlsx)</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleDownloadAuditCsv}>
                  <Download className="h-3.5 w-3.5 text-[#52525B]" aria-hidden="true" />
                  <span>Download CSV Log</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {primaryTransition && ticket.status !== 'closed' && (
              <AppButton
                type="button"
                variant="primary"
                size="sm"
                isLoading={
                  transitionMutation.isPending &&
                  transitionMutation.variables === primaryTransition
                }
                onClick={() => handleTransitionAction(primaryTransition)}
              >
                {primaryTransition === 'closed'
                  ? 'Close Work Order'
                  : `Move to ${TICKET_STATUS_META[primaryTransition]?.label ?? primaryTransition}`}
              </AppButton>
            )}
          </div>
        </div>

        {ticket.status === 'closed' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 text-xs text-[#1D1D1F]">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#0F766E]" />
              <div>
                <p className="font-semibold">Work Order Officially Closed and Archived</p>
                <p className="text-[11px] text-[#6E6E73]">
                  {ticket.closed_at ? `Closed on ${formatDateTime(ticket.closed_at)}. ` : ''}
                  Operational state is locked for compliance. Complete audit logs remain permanently downloadable.
                </p>
              </div>
            </div>
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              disabled={auditDownloadMode !== null}
              isLoading={auditDownloadMode === 'pdf'}
              loadingText="Preparing..."
              onClick={handleDownloadAuditPdf}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Final Audit</span>
            </AppButton>
          </div>
        )}
      </header>

      {/* Workflow Stepper */}
      <AppCard className="overflow-x-auto py-3">
        <ol className="flex min-w-[640px] items-center justify-between gap-2">
          {TICKET_WORKFLOW_ORDER.map((step, idx) => {
            const meta = TICKET_STATUS_META[step];
            const isCurrent = ticket.status === step;
            const isDone = currentStepIdx > idx;
            return (
              <li key={step} className="flex flex-1 items-center gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold font-mono',
                      isDone
                        ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                        : isCurrent
                        ? 'border-[#0071E3] bg-[#EFF6FF] text-[#0071E3]'
                        : 'border-[#E2E2E5] bg-white text-[#8E8E93]'
                    )}
                  >
                    {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : idx + 1}
                  </span>
                  <span
                    className={cn(
                      'whitespace-nowrap text-xs',
                      isCurrent
                        ? 'font-semibold text-[#1D1D1F]'
                        : isDone
                        ? 'font-medium text-[#1D1D1F]'
                        : 'text-[#8E8E93]'
                    )}
                  >
                    {meta?.label ?? step}
                  </span>
                </div>
                {idx < TICKET_WORKFLOW_ORDER.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-px flex-1',
                      isDone ? 'bg-[#1D1D1F]' : 'bg-[#E5E7EB]'
                    )}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </AppCard>

      {/* 2-Column Dossier Layout */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Dossier Details */}
        <div className="space-y-5 lg:col-span-7">
          {/* 01 Original Report */}
          <AppCard className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#F3F3F5] pb-3">
              <h2 className="text-sm font-semibold text-[#1A1A1A]">
                01 · Floor Fault Report
              </h2>
              <span className="text-[11px] text-[#8E8E93]">
                Reported by {ticket.created_by_name || 'Plant Supervisor'}
              </span>
            </div>

            <blockquote className="rounded-[8px] border border-[#EEEEEE] bg-[#F7F7F8] p-4 text-sm leading-relaxed text-[#1A1A1A]">
              &ldquo;{ticket.description || ticket.original_report || 'No detailed text available.'}&rdquo;
            </blockquote>

            <dl className="grid gap-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[#737373]">Machine Asset</dt>
                <dd className="mt-0.5 font-semibold text-[#1A1A1A]">{ticket.machine_name}</dd>
              </div>
              <div>
                <dt className="text-[#737373]">Bay / Location</dt>
                <dd className="mt-0.5 font-semibold text-[#1A1A1A]">
                  {ticket.machine_location || 'Plant Floor'}
                </dd>
              </div>
              <div>
                <dt className="text-[#737373]">Logged Timestamp</dt>
                <dd className="mt-0.5 font-mono text-[#1A1A1A]">
                  {formatDateTime(ticket.created_at)}
                </dd>
              </div>
            </dl>

            <div className="space-y-2 border-t border-[#F3F3F5] pt-3">
              <span className="block text-xs font-semibold text-[#737373]">Evidence Photographs (Max 3)</span>
              <ImageGallery images={ticket.evidence_images} />
            </div>
          </AppCard>

          {/* 02 Triage Dossier */}
          <AppCard className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#F3F3F5] pb-3">
              <h2 className="text-sm font-semibold text-[#1A1A1A]">
                02 · Routing &amp; Classification
              </h2>
              {canEditTriage && !editingTriage && (
                <AppButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingTriage(true)}
                >
                  <ClipboardEdit className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                  Edit Routing
                </AppButton>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#334155]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0071E3]" aria-hidden="true" />
              <span>
                <span className="font-semibold text-[#1D1D1F]">Human-in-the-loop:</span> All category and priority classifications are supervisor-confirmed.
              </span>
            </div>

            {editingTriage ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <AppSelect
                    label="Routing Category"
                    value={category}
                    onValueChange={(v) => setCategory(v as MaintenanceCategory)}
                    options={[
                      { value: 'mechanical', label: 'Mechanical' },
                      { value: 'electrical', label: 'Electrical' },
                      { value: 'hydraulic', label: 'Hydraulic' },
                      { value: 'pneumatic', label: 'Pneumatic' },
                      { value: 'unknown', label: 'Unknown' },
                    ]}
                  />
                  <AppSelect
                    label="Priority Level"
                    value={priority}
                    onValueChange={(v) => setPriority(v as TicketPriority)}
                    options={[
                      { value: 'low', label: 'Low (P4)' },
                      { value: 'medium', label: 'Medium (P3)' },
                      { value: 'high', label: 'High (P2)' },
                      { value: 'urgent', label: 'Urgent (P1)' },
                      { value: 'critical', label: 'Critical (P1)' },
                    ]}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <AppButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingTriage(false)}
                  >
                    Cancel
                  </AppButton>
                  <AppButton
                    type="button"
                    variant="primary"
                    size="sm"
                    isLoading={updateFieldsMutation.isPending}
                    onClick={() => updateFieldsMutation.mutate()}
                  >
                    <Save className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                    Save Changes
                  </AppButton>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-[8px] border border-[#EEEEEE] bg-[#F7F7F8] px-3.5 py-2.5 text-xs">
                  <span className="text-[#737373] font-medium">Category</span>
                  <CategoryBadge category={ticket.category} />
                </div>
                <div className="flex items-center justify-between rounded-[8px] border border-[#EEEEEE] bg-[#F7F7F8] px-3.5 py-2.5 text-xs">
                  <span className="text-[#737373] font-medium">Priority</span>
                  <PriorityBadge priority={ticket.priority} />
                </div>
              </div>
            )}

            {/* Recommended Safety & Diagnostic Checklist */}
            {ticket.recommended_checklist && ticket.recommended_checklist.length > 0 && (
              <div className="space-y-2 border-t border-[#F3F3F5] pt-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F]">
                  <ListChecks className="h-4 w-4 text-[#0071E3]" />
                  <span>Standard Diagnostic &amp; Safety Checklist</span>
                </div>
                <ul className="space-y-1 rounded-[8px] border border-[#EEEEEE] bg-[#FAFAFB] p-3 text-xs text-[#1A1A1A]">
                  {ticket.recommended_checklist.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[10px] text-[#8E8E93] mt-0.5">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </AppCard>

          {/* 05 Resolution Dossier */}
          <AppCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F3F5] pb-3">
              <h2 className="text-sm font-semibold text-[#1A1A1A]">
                05 · Resolution Verification
              </h2>
              {ticket.resolved_at && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Resolved {formatDateTime(ticket.resolved_at)}
                </span>
              )}
            </div>

            <AppTextarea
              label="Resolution Summary & Technical Corrective Actions"
              rows={3}
              value={resolutionText}
              onChange={(e) => setResolutionText(e.target.value)}
              disabled={ticket.status === 'closed'}
              placeholder="Document technical corrective actions, replacement part serials, and post-repair operational tests..."
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#737373]">
                {ticket.closed_at
                  ? `Closed on ${formatDateTime(ticket.closed_at)}`
                  : 'Requires technician resolution notes before closure.'}
              </span>

              <div className="flex flex-wrap gap-2">
                {allowedTransitions.includes('resolved') && (
                  <AppButton
                    type="button"
                    variant="primary"
                    size="sm"
                    className="bg-[#0F766E] border-[#0F766E] text-white hover:bg-[#0D625B]"
                    isLoading={
                      transitionMutation.isPending && transitionMutation.variables === 'resolved'
                    }
                    onClick={() => transitionMutation.mutate('resolved')}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                    Submit Resolution
                  </AppButton>
                )}
                {allowedTransitions.includes('closed') && ticket.status !== 'closed' && (
                  <AppButton
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setClosureDialogOpen(true)}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                    Sign-Off &amp; Close Work Order
                  </AppButton>
                )}
              </div>
            </div>
          </AppCard>
        </div>

        {/* Right Column: Workflow, Assignment & Timeline */}
        <div className="space-y-5 lg:col-span-5">
          {/* Workflow Controls */}
          <AppCard className="space-y-4">
            <h2 className="border-b border-[#F3F3F5] pb-3 text-sm font-semibold text-[#1A1A1A]">
              Workflow Operations
            </h2>

            {allowedTransitions.length > 0 && (
              <div className="space-y-3 rounded-[8px] border border-[#EEEEEE] bg-[#F7F7F8] p-3.5">
                <AppInput
                  label="Transition Note (Optional)"
                  value={transitionNote}
                  onChange={(e) => setTransitionNote(e.target.value)}
                  placeholder="e.g. Parts arriving tomorrow, awaiting shipment"
                />
                <div className="flex flex-wrap gap-2">
                  {allowedTransitions.map((nextStatus, idx) => (
                    <AppButton
                      key={nextStatus}
                      type="button"
                      variant={idx === 0 ? 'primary' : 'outline'}
                      size="sm"
                      isLoading={
                        transitionMutation.isPending &&
                        transitionMutation.variables === nextStatus
                      }
                      onClick={() => handleTransitionAction(nextStatus)}
                    >
                      {TICKET_STATUS_META[nextStatus]?.label ?? nextStatus}
                    </AppButton>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <span className="text-xs font-semibold text-[#737373]">Record Work Note</span>
              <AppTextarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Log physical diagnostic observations or repair notes..."
              />

              <AppButton
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                isLoading={addNoteMutation.isPending}
                onClick={() => addNoteMutation.mutate()}
              >
                <MessageSquarePlus className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                Record Note in Dossier
              </AppButton>
            </div>
          </AppCard>

          {/* Technician Matching & Assignment */}
          <AppCard className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#F3F3F5] pb-3">
              <h2 className="text-sm font-semibold text-[#1A1A1A]">
                Technician Assignment
              </h2>
              <span className="text-[11px] text-[#8E8E93]">
                {canAssign ? 'Supervisor Dispatches' : 'Assigned Technician'}
              </span>
            </div>

            <TechnicianMatchingPanel ticket={ticket} canAssign={canAssign} />
          </AppCard>

          {/* Activity Timeline */}
          <AppCard className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#F3F3F5] pb-3">
              <h2 className="text-sm font-semibold text-[#1A1A1A]">
                Audit Trail &amp; Events
              </h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={auditDownloadMode !== null}
                  onClick={handleDownloadAuditExcel}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0071E3] hover:underline disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-3 w-3" aria-hidden="true" />
                  {auditDownloadMode === 'xlsx' ? 'Exporting...' : 'Excel (.xlsx)'}
                </button>
                <button
                  type="button"
                  disabled={auditDownloadMode !== null}
                  onClick={handleDownloadAuditCsv}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525B] hover:underline disabled:opacity-50"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  {auditDownloadMode === 'csv' ? 'Exporting...' : 'CSV'}
                </button>
              </div>
            </div>
            <Timeline items={ticket.events || ticket.timeline} />
          </AppCard>
        </div>
      </div>

      {/* Work Order Closure Modal */}
      {closureDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[12px] border border-[#EEEEEE] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b border-[#F3F3F5] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[#1A1A1A]">
                  Formal Work Order Closure Sign-Off
                </h3>
                <p className="text-xs text-[#737373]">
                  Confirming final mechanical verification for {ticket.ticket_number} ({ticket.machine_name}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClosureDialogOpen(false)}
                className="text-xs text-[#737373] hover:text-[#1A1A1A]"
              >
                Cancel
              </button>
            </div>

            <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#334155]">
              Closing this work order marks the repair as verified and transitions the maintenance cycle to archived.
            </div>

            <AppTextarea
              label="Supervisor Sign-Off &amp; Closure Remarks"
              rows={3}
              value={closureNote}
              onChange={(e) => setClosureNote(e.target.value)}
              placeholder="e.g. Physical inspection completed. Motor shaft aligned and test run sustained for 30 minutes without vibration. Machine released to production."
              required
            />

            <div className="flex justify-end gap-2 pt-2">
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setClosureDialogOpen(false)}
              >
                Cancel
              </AppButton>
              <AppButton
                type="button"
                variant="primary"
                size="sm"
                isLoading={closeTicketMutation.isPending}
                onClick={() => closeTicketMutation.mutate()}
              >
                <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
                Confirm &amp; Archive Work Order
              </AppButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
