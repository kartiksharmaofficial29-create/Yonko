import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Info, Sparkles, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { faultReportsService, machinesService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/ErrorState';
import { FileUpload, type UploadedFilePreview } from '@/components/common/FileUpload';
import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppSelect } from '@/components/ui/AppSelect';
import { AppTextarea } from '@/components/ui/AppTextarea';
import { Checkbox } from '@/components/ui/Checkbox';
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
  { value: 'unknown', label: 'Unknown / Needs Inspection' },
];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low (P4)' },
  { value: 'medium', label: 'Medium (P3)' },
  { value: 'high', label: 'High (P2)' },
  { value: 'urgent', label: 'Urgent (P1)' },
  { value: 'critical', label: 'Critical (P1)' },
];

export function NewFaultReportPage() {
  useDocumentTitle('New Fault Report & NLP Triage');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const existingReportId = searchParams.get('reportId');

  const [machineId, setMachineId] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [files, setFiles] = React.useState<UploadedFilePreview[]>([]);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Active report + editable triage state
  const [activeReport, setActiveReport] = React.useState<FaultReport | null>(null);
  const [nlpResult, setNlpResult] = React.useState<NlpExtractionResult | null>(null);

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
      setActiveReport(report);
      setNlpResult(analysis);
      setEditComponent(analysis.component || '');
      setEditSymptoms((analysis.symptoms ?? []).join(', '));
      setEditImpact(analysis.production_impact || '');
      setEditCategory(analysis.suggested_category || report.final_category || 'unknown');
      setEditPriority(analysis.suggested_priority || report.final_priority || 'medium');
      setEditSummary(
        analysis.component
          ? `${analysis.component}: ${(analysis.symptoms ?? []).join(', ') || (report.raw_text || report.description || '').slice(0, 80)}`
          : (report.raw_text || report.description || '').slice(0, 100)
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

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      if (!machineId) {
        throw new Error('Select the affected machine asset before analyzing the fault report.');
      }
      if (description.trim().length < 8) {
        throw new Error('Provide a plain-language fault description (at least 8 characters).');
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

      // Re-run analysis if needed
      const analyzedData = await faultReportsService.analyzeReport(targetReport.id);
      const updatedReport = await faultReportsService.getById(targetReport.id);
      return {
        report: updatedReport,
        analysis: updatedReport.nlp_analysis || {
          component: analyzedData.extracted?.component || '',
          symptoms: analyzedData.extracted?.symptoms || [],
          production_impact: analyzedData.extracted?.production_impact || '',
          suggested_category: analyzedData.suggested_category || 'unknown',
          suggested_priority: analyzedData.suggested_priority || 'medium',
          confidence: analyzedData.confidence,
          explanation: analyzedData.explanation,
          recommended_checklist: analyzedData.recommended_checklist || [],
          requires_supervisor_review: true,
        },
      };
    },
    onSuccess: ({ report, analysis }) => {
      hydrateExtraction(report, analysis);
      queryClient.invalidateQueries({ queryKey: ['fault-reports'] });
      toast.success('NLP triage completed. Review and confirm suggested fields before ticket creation.');
    },
    onError: (err) => {
      setFormError(normalizeApiError(err).message);
    },
  });

  const convertMutation = useMutation({
    mutationFn: async () => {
      if (!activeReport) {
        throw new Error('Submit and analyze the fault report before converting to a ticket.');
      }
      if (!supervisorConfirmed) {
        throw new Error('Supervisor review confirmation is required before creating a maintenance ticket.');
      }

      // Persist supervisor modifications
      await faultReportsService.reviewReport(activeReport.id, {
        final_category: editCategory,
        final_priority: editPriority,
        supervisor_notes: [
          editSummary.trim() ? `Summary: ${editSummary.trim()}` : '',
          editComponent.trim() ? `Component: ${editComponent.trim()}` : '',
          editSymptoms.trim() ? `Symptoms: ${editSymptoms.trim()}` : '',
          editImpact.trim() ? `Impact: ${editImpact.trim()}` : '',
        ].filter(Boolean).join(' | '),
      });

      return faultReportsService.convertToTicket(activeReport.id);
    },
    onSuccess: (createdTicket) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['fault-reports'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Work Order ${createdTicket.ticket_number} created successfully.`);
      navigate(`/tickets/${createdTicket.id}`);
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });

  const machines = machinesQuery.data?.results ?? [];
  const selectedMachine = machines.find((m) => String(m.id) === machineId);

  const hasMissingCriticalInfo =
    Boolean(nlpResult?.missing_fields && nlpResult.missing_fields.length > 0) ||
    !editComponent.trim() ||
    !editSymptoms.trim();

  const isLowConfidence =
    typeof nlpResult?.confidence === 'number' && nlpResult.confidence < 0.65;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="02 // FAULT REPORT & NLP TRIAGE"
        title="New Fault Report"
        description="Describe an observed machine fault in plain language. RepairRadar's NLP engine suggests category and priority for supervisor review before ticket generation."
        breadcrumbs={[
          { label: 'Overview', to: '/dashboard' },
          { label: 'Fault Reports', to: '/reports' },
          { label: 'New Report' },
        ]}
        actions={
          <AppButton asChild variant="outline" size="sm">
            <Link to="/reports">Report Archive</Link>
          </AppButton>
        }
      />

      {machinesQuery.isError && (
        <ErrorState
          title="Could not load machine registry"
          message={normalizeApiError(machinesQuery.error).message}
          onRetry={() => machinesQuery.refetch()}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Report Creation Form */}
        <AppCard className="space-y-5 lg:col-span-5">
          <div className="border-b border-[#D8D4C8] pb-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#545851]">
              STEP 01 // FLOOR INTAKE
            </span>
            <h2 className="mt-1 font-editorial text-lg font-bold text-[#0C0D0B]">Report Creation Form</h2>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[4px] border border-[#FF4D4D] border-l-[4px] bg-[#FFF5F5] p-3 text-xs text-[#B91C1C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4D4D]" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <AppSelect
            label="Affected Machine Asset"
            required
            value={machineId}
            onValueChange={(val) => {
              setMachineId(val);
              if (activeReport) {
                setActiveReport(null);
                setNlpResult(null);
              }
            }}
            disabled={machinesQuery.isLoading || Boolean(activeReport?.ticket_id)}
            placeholder={
              machinesQuery.isLoading
                ? 'Loading machine registry...'
                : machines.length === 0
                ? 'No machines registered'
                : 'Select machine asset'
            }
            options={machines.map((m) => ({
              value: String(m.id),
              label: `${m.name} (${m.machine_type || 'Asset'})`,
              description: [m.location, m.model_number].filter(Boolean).join(' · ') || undefined,
            }))}
          />

          <AppTextarea
            label="Plain-Language Fault Description"
            required
            rows={5}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (activeReport) {
                setActiveReport(null);
                setNlpResult(null);
              }
            }}
            disabled={Boolean(activeReport?.ticket_id)}
            placeholder="Describe observed machine symptoms, abnormal noises, error indicators, and line impact (e.g., CNC lathe main spindle making severe grinding noise and vibrating at high RPM. Production stopped since morning shift.)"
          />

          <FileUpload
            files={files}
            onChange={setFiles}
            maxFiles={3}
            disabled={Boolean(activeReport)}
          />

          <div className="border-t border-[#D8D4C8] pt-4">
            <AppButton
              type="button"
              variant="primary"
              size="lg"
              className="w-full bg-[#FFB000] text-[#0C0D0B] font-semibold hover:bg-[#E59E00]"
              isLoading={analyzeMutation.isPending}
              loadingText="Analyzing Fault Report with NLP..."
              disabled={Boolean(activeReport?.ticket_id)}
              onClick={() => analyzeMutation.mutate()}
            >
              <Sparkles className="h-4 w-4 mr-1.5" aria-hidden="true" />
              Submit &amp; Run NLP Triage
            </AppButton>
          </div>
        </AppCard>

        {/* Right: NLP Analysis & Structured Supervisor Review */}
        <AppCard className="space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D4C8] pb-3">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#545851]">
                STEP 02 // NLP EXTRACTION &amp; SUPERVISOR CONFIRMATION
              </span>
              <h2 className="mt-1 font-editorial text-lg font-bold text-[#0C0D0B]">
                Suggested Work Order Triage
              </h2>
            </div>

            {nlpResult ? (
              supervisorConfirmed ? (
                <AppBadge tone="green">Supervisor Confirmed</AppBadge>
              ) : (
                <AppBadge tone="amber">Awaiting Human Review</AppBadge>
              )
            ) : (
              <AppBadge tone="neutral">Pending Analysis</AppBadge>
            )}
          </div>

          {/* Mandatory Product Disclaimer Banner */}
          <div className="flex items-start gap-2.5 rounded-[4px] border border-[#CC8D00] bg-[#FFF8EB] p-3 text-xs text-[#996A00]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB000]" aria-hidden="true" />
            <div>
              <span className="font-bold uppercase tracking-wider">Suggested Triage Notice:</span>{' '}
              NLP output is advisory only and does not prescribe repairs or auto-dispatch technicians. The supervisor must review and confirm category and priority before creating a ticket.
            </div>
          </div>

          {!nlpResult ? (
            <div className="rounded-[4px] border border-dashed border-[#8A8F86] bg-[#F5F3EC]/50 px-6 py-14 text-center">
              <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#8A8F86]" aria-hidden="true" />
              <h3 className="font-editorial text-base font-semibold text-[#0C0D0B]">
                No NLP Triage Generated Yet
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[#545851]">
                Select a machine asset and enter the plain-language fault report on the left, then click{' '}
                <strong className="text-[#0C0D0B]">Submit &amp; Run NLP Triage</strong>.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Original Report Summary */}
              <div className="grid gap-3 rounded-[4px] border border-[#D8D4C8] bg-[#F5F3EC] p-3.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#545851]">
                    Original Report Text
                  </span>
                  <p className="mt-1 text-xs italic text-[#0C0D0B]">
                    &ldquo;{activeReport?.raw_text || activeReport?.description || description}&rdquo;
                  </p>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#545851]">
                    Machine Asset
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#0C0D0B]">
                    {selectedMachine?.name ?? `Asset #${machineId}`}
                  </p>
                  {typeof nlpResult.confidence === 'number' && (
                    <span className="mt-1 inline-block font-mono text-[11px] font-medium text-[#545851]">
                      NLP Confidence: {Math.round(nlpResult.confidence * 100)}%
                    </span>
                  )}
                </div>
              </div>

              {/* Confidence / Missing Data Warnings */}
              {(hasMissingCriticalInfo || isLowConfidence) && (
                <div
                  role="status"
                  className="space-y-1 rounded-[4px] border border-[#CC8D00] bg-[#FFF8EB] p-3 text-xs text-[#996A00]"
                >
                  <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#FFB000]" aria-hidden="true" />
                    <span>Supervisor Attention Recommended</span>
                  </div>
                  {isLowConfidence && (
                    <p>
                      Confidence score is below threshold ({Math.round((nlpResult.confidence ?? 0) * 100)}%). Please double check routing category and priority.
                    </p>
                  )}
                  {hasMissingCriticalInfo && (
                    <p>Please confirm the specific component and observable symptoms in the fields below.</p>
                  )}
                </div>
              )}

              {/* Editable Structured Fields */}
              <div className="grid gap-4 sm:grid-cols-2">
                <AppInput
                  label="Work Order Title / Summary"
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  placeholder="Concise summary for technician dossier"
                />

                <AppInput
                  label="Affected Component (Extracted)"
                  value={editComponent}
                  onChange={(e) => setEditComponent(e.target.value)}
                  placeholder="e.g. Spindle, Hydraulic Pump, Relay"
                />

                <AppInput
                  label="Observed Symptoms"
                  value={editSymptoms}
                  onChange={(e) => setEditSymptoms(e.target.value)}
                  placeholder="e.g. Grinding noise, high vibration, oil leak"
                />

                <AppInput
                  label="Production Impact"
                  value={editImpact}
                  onChange={(e) => setEditImpact(e.target.value)}
                  placeholder="e.g. Line halted, output degraded"
                />

                <AppSelect
                  label="Routing Category (Supervisor Confirmed)"
                  value={editCategory}
                  onValueChange={(val) => setEditCategory(val as MaintenanceCategory)}
                  options={CATEGORY_OPTIONS}
                />

                <AppSelect
                  label="Priority Level (Supervisor Confirmed)"
                  value={editPriority}
                  onValueChange={(val) => setEditPriority(val as TicketPriority)}
                  options={PRIORITY_OPTIONS}
                />
              </div>

              {nlpResult.explanation && (
                <div className="rounded-[4px] border border-[#D8D4C8] bg-white p-3">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#545851]">
                    NLP Engine Reasoning
                  </span>
                  <p className="mt-1 text-xs text-[#0C0D0B] leading-relaxed">
                    {nlpResult.explanation}
                  </p>
                </div>
              )}

              {/* Confirmation & Convert to Ticket */}
              <div className="space-y-4 border-t border-[#D8D4C8] pt-4">
                <Checkbox
                  id="supervisor-confirm"
                  checked={supervisorConfirmed}
                  onCheckedChange={setSupervisorConfirmed}
                  label={
                    <span className="font-semibold text-xs text-[#0C0D0B]">
                      I have reviewed and confirmed the extracted component, symptoms, category, and priority. I authorize generating a formal maintenance work order.
                    </span>
                  }
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#545851]">
                    <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                    Human review gate enforced
                  </span>

                  <AppButton
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={!supervisorConfirmed || Boolean(activeReport?.ticket_id)}
                    isLoading={convertMutation.isPending}
                    loadingText="Generating Work Order..."
                    className="bg-[#FFB000] text-[#0C0D0B] font-bold hover:bg-[#E59E00]"
                    onClick={() => convertMutation.mutate()}
                  >
                    Convert to Ticket
                    <ArrowRight className="h-4 w-4 ml-1.5" aria-hidden="true" />
                  </AppButton>
                </div>
              </div>
            </div>
          )}
        </AppCard>
      </div>
    </div>
  );
}
