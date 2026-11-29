import * as React from 'react';
import { createTimeline, stagger } from 'animejs';
import { RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { cn, prefersReducedMotion } from '@/lib/utils';

interface TriageScenario {
  id: string;
  label: string;
  ticketPreviewId: string;
  rawText: string;
  tokens: Array<{ phrase: string; field: string }>;
  extraction: {
    machine: string;
    component: string;
    symptoms: string;
    impact: string;
    category: string;
    priority: string;
    priorityTone: 'amber' | 'red';
  };
  statusLabel: string;
}

const SCENARIOS: TriageScenario[] = [
  {
    id: 'cnc-spindle',
    label: 'CNC Spindle',
    ticketPreviewId: 'WO-1042',
    rawText: 'CNC spindle making grinding noise. Production stopped since morning.',
    tokens: [
      { phrase: 'CNC', field: 'Machine' },
      { phrase: 'spindle', field: 'Component' },
      { phrase: 'grinding noise', field: 'Symptom' },
      { phrase: 'Production stopped since morning', field: 'Impact' },
    ],
    extraction: {
      machine: 'CNC-02',
      component: 'Spindle',
      symptoms: 'Grinding noise',
      impact: 'Production stopped',
      category: 'Mechanical',
      priority: 'High',
      priorityTone: 'amber',
    },
    statusLabel: 'Requires supervisor review',
  },
  {
    id: 'hydraulic-press',
    label: 'Hydraulic Press',
    ticketPreviewId: 'WO-1045',
    rawText: 'Press #4 main cylinder losing pressure mid-cycle, oil mist near seal.',
    tokens: [
      { phrase: 'Press #4', field: 'Machine' },
      { phrase: 'main cylinder', field: 'Component' },
      { phrase: 'losing pressure mid-cycle, oil mist', field: 'Symptom' },
    ],
    extraction: {
      machine: 'HYD-04',
      component: 'Main cylinder / seal',
      symptoms: 'Pressure drop, oil mist',
      impact: 'Cycle interruption',
      category: 'Hydraulic',
      priority: 'Critical',
      priorityTone: 'red',
    },
    statusLabel: 'Requires supervisor review',
  },
];

function renderHighlightedReport(
  rawText: string,
  tokens: Array<{ phrase: string; field: string }>
): React.ReactNode {
  const parts: Array<{ text: string; field?: string }> = [];
  let cursor = 0;

  tokens.forEach((tok) => {
    const idx = rawText.indexOf(tok.phrase, cursor);
    if (idx === -1) return;
    if (idx > cursor) {
      parts.push({ text: rawText.slice(cursor, idx) });
    }
    parts.push({ text: rawText.slice(idx, idx + tok.phrase.length), field: tok.field });
    cursor = idx + tok.phrase.length;
  });
  if (cursor < rawText.length) {
    parts.push({ text: rawText.slice(cursor) });
  }

  return (
    <>
      {parts.map((part, i) =>
        part.field ? (
          <span
            key={i}
            data-hero-highlight="true"
            className="rounded-[3px] border-b border-[#1C5D43] bg-[#E9F3EE] px-1 font-medium text-[#111613]"
          >
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  );
}

export function HeroTransformationStage() {
  const [scenarioIdx, setScenarioIdx] = React.useState(0);
  const [runKey, setRunKey] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const scenario = SCENARIOS[scenarioIdx];

  React.useEffect(() => {
    const root = containerRef.current;
    if (!root || prefersReducedMotion()) return;

    const stage1 = root.querySelector('[data-stage="1"]');
    const highlights = root.querySelectorAll('[data-hero-highlight="true"]');
    const stage2 = root.querySelector('[data-stage="2"]');
    const extractRows = root.querySelectorAll('[data-extract-row="true"]');
    const stage3 = root.querySelector('[data-stage="3"]');
    const ticketRows = root.querySelectorAll('[data-ticket-row="true"]');

    const tl = createTimeline({
      defaults: { ease: 'outCubic' },
    });

    if (stage1) {
      tl.add(stage1, { opacity: [0.25, 1], translateY: [6, 0], duration: 320 });
    }
    if (highlights.length > 0) {
      tl.add(
        highlights,
        {
          backgroundColor: ['rgba(233,243,238,0)', 'rgba(233,243,238,1)'],
          duration: 300,
          delay: stagger(90),
        },
        '+=100'
      );
    }
    if (stage2) {
      tl.add(stage2, { opacity: [0.35, 1], translateY: [6, 0], duration: 320 });
    }
    if (extractRows.length > 0) {
      tl.add(extractRows, { opacity: [0, 1], translateX: [-5, 0], duration: 240, delay: stagger(65) });
    }
    if (stage3) {
      tl.add(stage3, { opacity: [0.35, 1], translateY: [6, 0], duration: 320 });
    }
    if (ticketRows.length > 0) {
      tl.add(ticketRows, { opacity: [0, 1], translateY: [4, 0], duration: 240, delay: stagger(55) }, '-=120');
    }

    return () => {
      tl.revert();
    };
  }, [scenarioIdx, runKey]);

  const extractionEntries = [
    { label: 'Machine', value: scenario.extraction.machine },
    { label: 'Component', value: scenario.extraction.component },
    { label: 'Symptoms', value: scenario.extraction.symptoms },
    { label: 'Impact', value: scenario.extraction.impact },
  ];

  return (
    <div
      ref={containerRef}
      className="rounded-[10px] border border-[#E5E7E2] bg-white shadow-[0_1px_3px_rgba(17,22,19,0.04)]"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7E2] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-[1px] bg-[#1C5D43]" aria-hidden="true" />
          <span className="text-xs font-medium text-[#111613]">
            From report to work order
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {SCENARIOS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScenarioIdx(idx)}
              className={cn(
                'rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition-colors',
                scenarioIdx === idx
                  ? 'bg-[#E9F3EE] text-[#1C5D43]'
                  : 'text-[#646B66] hover:bg-[#F1F2EE] hover:text-[#111613]'
              )}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRunKey((k) => k + 1)}
            aria-label="Replay triage sequence"
            className="inline-flex items-center gap-1 rounded-[5px] border border-[#E5E7E2] bg-[#F8F8F6] px-2 py-1 text-[11px] text-[#646B66] transition-colors hover:text-[#111613]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Replay
          </button>
        </div>
      </div>

      {/* 3 Connected Clean Columns */}
      <div className="grid divide-y divide-[#E5E7E2] md:grid-cols-3 md:divide-x md:divide-y-0">
        {/* 01 Raw Report */}
        <div data-stage="1" className="flex flex-col justify-between p-4 sm:p-5">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[#646B66]">
              01 · Raw report
            </span>
            <blockquote className="mt-3 rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] p-3.5 text-xs leading-relaxed text-[#111613]">
              &ldquo;{renderHighlightedReport(scenario.rawText, scenario.tokens)}&rdquo;
            </blockquote>
          </div>
          <span className="mt-4 block font-mono text-[10px] text-[#646B66]">
            Plain-language floor intake
          </span>
        </div>

        {/* 02 Intelligent Triage */}
        <div data-stage="2" className="flex flex-col justify-between bg-[#FBFBFA] p-4 sm:p-5">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[#646B66]">
              02 · Intelligent triage
            </span>
            <dl className="mt-3 space-y-2">
              {extractionEntries.map((entry) => (
                <div
                  key={entry.label}
                  data-extract-row="true"
                  className="flex items-center justify-between gap-2 border-b border-[#ECEEE9] pb-1.5 text-xs last:border-b-0"
                >
                  <dt className="text-[#646B66]">{entry.label}</dt>
                  <dd className="font-medium text-[#111613] text-right">{entry.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <span className="mt-4 block font-mono text-[10px] text-[#1C5D43]">
            Extracted for review
          </span>
        </div>

        {/* 03 Structured Work Order */}
        <div data-stage="3" className="flex flex-col justify-between p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#646B66]">
                03 · Work order
              </span>
              <span className="font-mono text-[10px] font-medium text-[#111613]">
                {scenario.ticketPreviewId}
              </span>
            </div>

            <div className="mt-3 space-y-2.5 text-xs">
              <div data-ticket-row="true" className="flex items-center justify-between">
                <span className="text-[#646B66]">Category</span>
                <span className="font-medium text-[#111613]">{scenario.extraction.category}</span>
              </div>
              <div data-ticket-row="true" className="flex items-center justify-between">
                <span className="text-[#646B66]">Priority</span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium',
                    scenario.extraction.priorityTone === 'red'
                      ? 'border-[#E6D6D6] bg-[#FCF9F9] text-[#7A2E2E]'
                      : 'border-[#E3DFD3] bg-[#FAF9F5] text-[#5C4924]'
                  )}
                >
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  {scenario.extraction.priority}
                </span>
              </div>
              <div data-ticket-row="true" className="pt-1">
                <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-[5px] border border-[#C5DDD1] bg-[#E9F3EE] px-2.5 py-1.5 text-[11px] font-medium text-[#1C5D43]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {scenario.statusLabel}
                </span>
              </div>
            </div>
          </div>
          <span className="mt-4 block font-mono text-[10px] text-[#646B66]">
            Supervisor approves dispatch
          </span>
        </div>
      </div>
    </div>
  );
}
