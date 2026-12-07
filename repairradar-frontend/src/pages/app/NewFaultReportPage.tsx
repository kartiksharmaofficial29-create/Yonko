import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { faultReportsService, machinesService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/ErrorState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FileUpload, type UploadedFilePreview } from '@/components/common/FileUpload';
import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { AppTextarea } from '@/components/ui/AppTextarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AppBadge } from '@/components/ui/AppBadge';
import type {
  FaultReport,
  MaintenanceCategory,
  NlpExtractionResult,
  TicketPriority,
} from '@/types';

const CATEGORY_OPTIONS = [
  { value: 'mechanical', label: 'Mechanical' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'hydraulic', label: 'Hydraulic' },
  { value: 'pneumatic', label: 'Pneumatic' },
  { value: 'unknown', label: 'General / Inspection Required' },
];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low (P4)' },
  { value: 'medium', label: 'Medium (P3)' },
  { value: 'high', label: 'High (P2)' },
  { value: 'urgent', label: 'Urgent (P1)' },
  { value: 'critical', label: 'Critical (P1)' },
];

export function NewFaultReportPage() {
  useDocumentTitle('New Fault Report');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const existingReportId = searchParams.get('reportId');

  const [machineId, setMachineId] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [files, setFiles] = React.useState<UploadedFilePreview[]>([]);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = React.useState(false);

  const [activeReport, setActiveReport] = React.useState<FaultReport | null>(null);
  const [nlpResult, setNlpResult] = React.useState<NlpExtractionResult | null>(null);
  const [spellingCorrections, setSpellingCorrections] = React.useState<
    Array<{ from: string; to: string }>
  >([]);
  const [originalRawText, setOriginalRawText] = React.useState('');

  const [editComponent, setEditComponent] = React.useState('');
  const [editSymptoms, setEditSymptoms] = React.useState('');
  const [editImpact, setEditImpact] = React.useState('');
  const [editCategory, setEditCategory] = React.useState<MaintenanceCategory>('unknown');
  const [editPriority, setEditPriority] = React.useState<TicketPriority>('medium');
  const [editSummary, setEditSummary] = React.useState('');
  const [supervisorConfirmed, setSupervisorConfirmed] = React.useState(false);

  const machinesQuery = useQuery({
    queryKey: ['machines', 'selector'],
    queryFn: ({ signal }) => machinesService.list(undefined, signal),
  });

  const existingReportQuery = useQuery({
    queryKey: ['fault-report', existingReportId],
    enabled: Boolean(existingReportId),
    queryFn: ({ signal }) => faultReportsService.getById(existingReportId!, signal),
  });

  const hydrateExtraction = React.useCallback(
    (report: FaultReport, analysis: NlpExtractionResult) => {
      const correctedText = (
        report.normalized_text ||
        analysis.normalized_text ||
        report.raw_text ||
        report.description ||
        ''
      ).trim();
      const rawInput = (report.raw_text || report.description || '').trim();
      const corrections =
        analysis.spelling_corrections ?? report.nlp_result?.spelling_corrections ?? [];

      setActiveReport(report);
      setNlpResult(analysis);
      setOriginalRawText(rawInput);
      setSpellingCorrections(corrections);
      if (correctedText) {
        setDescription(correctedText);
      }
      setEditComponent(analysis.component || '');
      setEditSymptoms((analysis.symptoms ?? []).join(', '));
      setEditImpact(analysis.production_impact || '');
      setEditCategory(report.final_category || analysis.suggested_category || 'unknown');
      setEditPriority(report.final_priority || analysis.suggested_priority || 'medium');
      setEditSummary(
        analysis.component
          ? `${analysis.component}: ${(analysis.symptoms ?? []).join(', ') || correctedText.slice(0, 80)}`
          : correctedText.slice(0, 100)
      );
      setSupervisorConfirmed(false);
    },
    []
  );

  React.useEffect(() => {
    const existing = existingReportQuery.data;
    if (!existing) return;
    setMachineId(String(existing.machine?.id ?? existing.machine));
    setDescription(existing.raw_text || existing.description || '');
    setActiveReport(existing);
    if (existing.nlp_analysis) {
      hydrateExtraction(existing, existing.nlp_analysis);
    }
  }, [existingReportQuery.data, hydrateExtraction]);

  React.useEffect(() => {
    return () => {
      files.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    };
  }, [files]);

  const handleReset = () => {
    setMachineId('');
    setDescription('');
    setFiles([]);
    setFormError(null);
    setActiveReport(null);
    setNlpResult(null);
    setSpellingCorrections([]);
    setOriginalRawText('');
    setEditComponent('');
    setEditSymptoms('');
    setEditImpact('');
    setEditCategory('unknown');
    setEditPriority('medium');
    setEditSummary('');
    setSupervisorConfirmed(false);
    if (existingReportId) {
      setSearchParams({}, { replace: true });
    }
  };

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      if (!machineId) {
        throw new Error('Select a machine before submitting the fault report.');
      }
      if (description.trim().length < 8) {
        throw new Error('Provide a fault description of at least 8 characters.');
      }

      let targetReport = activeReport;

      if (!targetReport) {
        const fd = new FormData();
        fd.append('machine', machineId);
        fd.append('raw_text', description.trim());
        files.forEach((item) => {
          fd.append('images', item.file);
        });
        targetReport = await faultReportsService.create(fd);
        setActiveReport(targetReport);
      }

      if (targetReport.nlp_analysis) {
        return { report: targetReport, analysis: targetReport.nlp_analysis };
      }

      const analyzedData = await faultReportsService.analyzeReport(targetReport.id);
      const updatedReport = await faultReportsService.getById(targetReport.id);
        return {
          report: updatedReport,
          analysis: updatedReport.nlp_analysis || {
            component: analyzedData.extracted?.component || '',
            symptoms: analyzedData.extracted?.symptoms || [],
            production_impact:
              analyzedData.extracted?.production_impact || analyzedData.extracted?.impact || '',
            suggested_category: analyzedData.suggested_category || 'unknown',
            suggested_priority: analyzedData.suggested_priority || 'medium',
            confidence: analyzedData.confidence,
            explanation: analyzedData.explanation,
            recommended_checklist: analyzedData.recommended_checklist || [],
            requires_supervisor_review: true,
            normalized_text: analyzedData.normalized_text || updatedReport.normalized_text || '',
            spelling_corrections: analyzedData.spelling_corrections || [],
          },
        };
    },
    onSuccess: ({ report, analysis }) => {
      hydrateExtraction(report, analysis);
      queryClient.invalidateQueries({ queryKey: ['fault-reports'] });
      toast.success('Report logged. Review suggested fields before creating a work order.');
    },
    onError: (err) => {
      const normalized = normalizeApiError(err);
      setFormError(normalized.message);
      toast.error(normalized.title || 'Submission failed', {
        description: normalized.message,
      });
    },
  });

  const convertMutation = useMutation({
    mutationFn: async () => {
      if (!activeReport) {
        throw new Error('Submit the fault report before converting to a work order.');
      }
      if (!supervisorConfirmed) {
        throw new Error('Confirm the reviewed classification fields first.');
      }

      await faultReportsService.reviewReport(activeReport.id, {
        final_category: editCategory,
        final_priority: editPriority,
        supervisor_notes: [
          editSummary.trim() ? `Summary: ${editSummary.trim()}` : '',
          editComponent.trim() ? `Component: ${editComponent.trim()}` : '',
          editSymptoms.trim() ? `Symptoms: ${editSymptoms.trim()}` : '',
          editImpact.trim() ? `Impact: ${editImpact.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' | '),
      });

      return faultReportsService.convertToTicket(activeReport.id);
    },
    onSuccess: (createdTicket) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['fault-reports'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Work Order ${createdTicket.ticket_number} created.`);
      navigate(`/tickets/${createdTicket.id}`);
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  const discardMutation = useMutation({
    mutationFn: async () => {
      if (!activeReport) return;
      await faultReportsService.discard(activeReport.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fault-reports'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDiscardDialogOpen(false);
      toast.success('Fault report discarded.');
      handleReset();
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const machines = machinesQuery.data?.results ?? [];
  const selectedMachine = machines.find((m) => String(m.id) === machineId);
  const linkedTicketId = activeReport?.ticket_id || activeReport?.converted_ticket_id;
  const isConverted = Boolean(linkedTicketId || activeReport?.status === 'converted_to_ticket');

  const isLowConfidence =
    typeof nlpResult?.confidence === 'number' && nlpResult.confidence < 0.65;
  const needsDetailCheck =
    isLowConfidence || !editComponent.trim() || !editSymptoms.trim();

  return (
    <div className="space-y-5">
      <PageHeader
        title="New Fault Report"
        description="Log a machine fault and confirm classification details to create a maintenance work order."
        breadcrumbs={[
          { label: 'Overview', to: '/dashboard' },
          { label: 'Fault Reports', to: '/reports' },
          { label: activeReport ? `FR-${activeReport.id}` : 'New Report' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {(activeReport || description || machineId) && (
              <AppButton type="button" variant="outline" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </AppButton>
            )}
            <AppButton asChild variant="outline" size="sm">
              <Link to="/reports">View All Reports</Link>
            </AppButton>
          </div>
        }
      />

      {machinesQuery.isError &&
        (() => {
          const normalized = normalizeApiError(machinesQuery.error);
          return (
            <ErrorState
              title="Could not load machine registry"
              message={normalized.message}
              onRetry={() => machinesQuery.refetch()}
            />
          );
        })()}

      {existingReportQuery.isError &&
        (() => {
          const normalized = normalizeApiError(existingReportQuery.error);
          return (
            <ErrorState
              title="Could not load fault report"
              message={normalized.message}
              onRetry={() => existingReportQuery.refetch()}
            />
          );
        })()}

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left: Report Intake */}
        <AppCard className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#F3F3F5] pb-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1A1A1A]">1. Fault Intake</h2>
              <p className="text-xs text-[#8E8E93]">Machine selection, symptoms, and photos</p>
            </div>
            {activeReport && (
              <span className="rounded-[6px] bg-[#F7F7F8] px-2 py-1 font-mono text-[11px] font-medium text-[#525252]">
                FR-{activeReport.id}
              </span>
            )}
          </div>

          {formError && (
            <ErrorAlert
              title="Fault Intake Check"
              message={formError}
            />
          )}

          <AppSelect
            label="Machine Asset"
            required
            value={machineId}
            onValueChange={(val) => {
              setMachineId(val);
              if (activeReport) {
                setActiveReport(null);
                setNlpResult(null);
              }
            }}
            disabled={machinesQuery.isLoading || isConverted}
            placeholder={
              machinesQuery.isLoading
                ? 'Loading machines...'
                : machines.length === 0
                  ? 'No machines registered'
                  : 'Select machine'
            }
            options={machines.map((m) => ({
              value: String(m.id),
              label: `${m.name} (${m.machine_type || 'Asset'})`,
              description: [m.location, m.model_number].filter(Boolean).join(' · ') || undefined,
            }))}
          />

          <AppTextarea
            label="Fault Description"
            required
            rows={5}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (activeReport) {
                setActiveReport(null);
                setNlpResult(null);
                setSpellingCorrections([]);
                setOriginalRawText('');
              }
            }}
            disabled={isConverted}
            placeholder="Describe abnormal noise, temperature spike, leak, error indicator, and production impact..."
          />

          {nlpResult &&
            (spellingCorrections.length > 0 ||
              (originalRawText && description && originalRawText !== description)) && (
              <div
                data-testid="nlp-spelling-corrections"
                className="rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#334155]"
              >
                <span className="font-semibold text-[#1A1A1A]">
                  Spelling auto-corrected after NLP analysis
                </span>
                {spellingCorrections.length > 0 && (
                  <span className="ml-1.5 text-[#525252]">
                    (
                    {spellingCorrections
                      .slice(0, 6)
                      .map((c) => `${c.from} -> ${c.to}`)
                      .join(', ')}
                    {spellingCorrections.length > 6 ? ', ...' : ''})
                  </span>
                )}
              </div>
            )}

          {activeReport?.images && activeReport.images.length > 0 && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#525252]">Attached Evidence</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeReport.images.map((img) => (
                  <a
                    key={img.id}
                    href={img.image}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-[8px] border border-[#EEEEEE] bg-[#FAFAFB]"
                  >
                    <img
                      src={img.image}
                      alt={img.original_filename || 'Fault evidence'}
                      className="h-20 w-full object-cover"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}

          {!activeReport && (
            <FileUpload files={files} onChange={setFiles} maxFiles={3} />
          )}

          <div className="border-t border-[#F3F3F5] pt-4">
            <AppButton
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={analyzeMutation.isPending}
              loadingText="Analyzing Fault Report..."
              disabled={isConverted || Boolean(activeReport && nlpResult)}
              onClick={() => analyzeMutation.mutate()}
            >
              <ClipboardCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {activeReport && nlpResult ? 'Report Analyzed' : 'Submit & Extract Triage'}
            </AppButton>
          </div>
        </AppCard>

        {/* Right: Structured Review & Work Order Conversion */}
        <AppCard className="space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F3F5] pb-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                2. Triage Review &amp; Work Order
              </h2>
              <p className="text-xs text-[#8E8E93]">
                {selectedMachine
                  ? `${selectedMachine.name}${selectedMachine.location ? ` · ${selectedMachine.location}` : ''}`
                  : 'Review extracted details before creating the ticket'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {typeof nlpResult?.confidence === 'number' && (
                <span className="rounded-[6px] bg-[#F7F7F8] px-2.5 py-1 text-[11px] font-medium text-[#525252] tabular-nums">
                  {Math.round(nlpResult.confidence * 100)}% confidence
                </span>
              )}
              {isConverted ? (
                <AppBadge tone="green">Converted</AppBadge>
              ) : nlpResult ? (
                supervisorConfirmed ? (
                  <AppBadge tone="green">Ready to Create</AppBadge>
                ) : (
                  <AppBadge tone="amber">Awaiting Confirmation</AppBadge>
                )
              ) : (
                <AppBadge tone="neutral">Pending Intake</AppBadge>
              )}
            </div>
          </div>

          {!nlpResult ? (
            <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-[#E2E2E5] bg-[#FAFAFB] px-6 py-14 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#737373] shadow-xs">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[#1A1A1A]">
                No triage fields extracted yet
              </h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#8E8E93]">
                Complete step 1 on the left and submit the fault report to populate category, priority, and affected component fields for review.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {needsDetailCheck && !isConverted && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#334155]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                  <span>
                    Please verify the component, symptoms, category, and priority fields below before creating the work order.
                  </span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <AppInput
                  label="Work Order Title"
                  value={editSummary}
                  disabled={isConverted}
                  onChange={(e) => setEditSummary(e.target.value)}
                  placeholder="Concise summary for technician queue"
                />

                <AppInput
                  label="Affected Component"
                  value={editComponent}
                  disabled={isConverted}
                  onChange={(e) => setEditComponent(e.target.value)}
                  placeholder="e.g. Spindle, Hydraulic Pump, Relay"
                />

                <AppInput
                  label="Observed Symptoms"
                  value={editSymptoms}
                  disabled={isConverted}
                  onChange={(e) => setEditSymptoms(e.target.value)}
                  placeholder="e.g. Vibration, grinding noise, oil leak"
                />

                <AppInput
                  label="Production Impact"
                  value={editImpact}
                  disabled={isConverted}
                  onChange={(e) => setEditImpact(e.target.value)}
                  placeholder="e.g. Line stopped, reduced throughput"
                />

                <AppSelect
                  label="Category"
                  value={editCategory}
                  disabled={isConverted}
                  onValueChange={(val) => setEditCategory(val as MaintenanceCategory)}
                  options={CATEGORY_OPTIONS}
                />

                <AppSelect
                  label="Priority"
                  value={editPriority}
                  disabled={isConverted}
                  onValueChange={(val) => setEditPriority(val as TicketPriority)}
                  options={PRIORITY_OPTIONS}
                />
              </div>

              <div className="rounded-[8px] border border-[#EEEEEE] bg-[#FAFAFB] px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="block text-[11px] font-medium text-[#737373]">
                    Fault Summary (Auto-Corrected)
                  </span>
                  {(spellingCorrections.length > 0 ||
                    (originalRawText && description && originalRawText !== description)) && (
                    <span className="rounded bg-[#EEF5FC] px-2 py-0.5 text-[10px] font-medium text-[#1D4ED8]">
                      Spelling corrected
                    </span>
                  )}
                </div>
                <p
                  data-testid="corrected-fault-summary"
                  className="mt-1 text-xs leading-relaxed text-[#1A1A1A]"
                >
                  {activeReport?.normalized_text || nlpResult.normalized_text || description}
                </p>
              </div>

              {nlpResult.explanation && (
                <div className="rounded-[8px] border border-[#EEEEEE] bg-[#FAFAFB] px-3.5 py-3">
                  <span className="block text-[11px] font-medium text-[#737373]">
                    Classification Rationale
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-[#262626]">
                    {nlpResult.explanation}
                  </p>
                </div>
              )}

              {nlpResult.recommended_checklist && nlpResult.recommended_checklist.length > 0 && (
                <div className="rounded-[8px] border border-[#EEEEEE] bg-white px-3.5 py-3">
                  <span className="block text-[11px] font-medium text-[#737373]">
                    Suggested Inspection Checklist
                  </span>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#262626]">
                    {nlpResult.recommended_checklist.slice(0, 4).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0071E3]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Footer Action Gate */}
              {isConverted && linkedTicketId ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEEEEE] pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Work order {activeReport?.ticket_number || `#${linkedTicketId}`} created
                  </span>
                  <AppButton asChild variant="primary" size="md">
                    <Link to={`/tickets/${linkedTicketId}`}>
                      <span>Open Work Order</span>
                      <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </AppButton>
                </div>
              ) : (
                <div className="space-y-4 border-t border-[#EEEEEE] pt-4">
                  <Checkbox
                    id="supervisor-confirm"
                    checked={supervisorConfirmed}
                    onCheckedChange={setSupervisorConfirmed}
                    label={
                      <span className="text-xs font-medium text-[#1A1A1A]">
                        I have verified the component, category, and priority details and approve creating this maintenance work order.
                      </span>
                    }
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {activeReport && activeReport.status !== 'discarded' ? (
                      <AppButton
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => setDiscardDialogOpen(true)}
                      >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                        Discard Draft
                      </AppButton>
                    ) : (
                      <span />
                    )}

                    <AppButton
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={!supervisorConfirmed}
                      isLoading={convertMutation.isPending}
                      loadingText="Creating Work Order..."
                      onClick={() => convertMutation.mutate()}
                    >
                      Convert to Ticket
                      <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                    </AppButton>
                  </div>
                </div>
              )}
            </div>
          )}
        </AppCard>
      </div>

      <ConfirmDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title={`Discard Report FR-${activeReport?.id ?? ''}?`}
        description="This marks the fault report as discarded and clears the triage form."
        confirmLabel="Discard Report"
        isLoading={discardMutation.isPending}
        onConfirm={() => discardMutation.mutate()}
      />
    </div>
  );
}
