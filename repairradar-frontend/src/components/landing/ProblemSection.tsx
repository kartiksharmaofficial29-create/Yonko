import * as React from 'react';
import { AlertCircle, CheckSquare, Square } from 'lucide-react';
import { cn } from '@/lib/utils';

const VAGUE_REPORTS = [
  {
    id: 'not-working',
    quote: '"Machine not working."',
    context: 'Submitted at shift handover without asset ID, subsystem, or observable symptom.',
    missingFields: [
      'Machine identifier or line location',
      'Affected mechanical or electrical component',
      'Audible, thermal, or sensor fault symptom',
      'Production line stoppage status',
    ],
    structured: 'CNC-02 · Spindle bearing grinding · Mechanical · High',
  },
  {
    id: 'urgent-help',
    quote: '"Urgent: need help."',
    context: 'Escalated without maintenance discipline, hazard isolation details, or priority scope.',
    missingFields: [
      'Required trade skill (hydraulic, electrical, mechanical)',
      'Lockout or pressure hazard indicator',
      'Specific subsystem boundary',
      'Verified urgency relative to concurrent jobs',
    ],
    structured: 'HYD-04 · Manifold seal pressure drop · Hydraulic · Critical',
  },
  {
    id: 'production-stopped',
    quote: '"Production stopped."',
    context: 'States business impact only, with no technical entry point for the assigned technician.',
    missingFields: [
      'Primary symptom observed on the line',
      'Upstream feeder vs. actuator scope',
      'Attached inspection photo or alarm code',
      'Supervisor priority sign-off',
    ],
    structured: 'PKG-B1 · Diverter actuator stalling · Pneumatic · High',
  },
];

export function ProblemSection() {
  const [activeId, setActiveId] = React.useState(VAGUE_REPORTS[0].id);
  const active = VAGUE_REPORTS.find((item) => item.id === activeId) ?? VAGUE_REPORTS[0];

  return (
    <section className="border-t border-[#E5E7E2] bg-[#F8F8F6] py-16 sm:py-24">
      <div className="container">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left Authentic Diagnostic Comparison Panel (Zero AI photos) */}
          <div className="lg:col-span-6">
            <div className="rounded-[8px] border border-[#E5E7E2] bg-white">
              <div className="flex items-center justify-between border-b border-[#E5E7E2] bg-[#F4F5F2] px-5 py-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#111613]">
                  <AlertCircle className="h-4 w-4 text-[#9E3535]" aria-hidden="true" />
                  <span>Unstructured report audit</span>
                </div>
                <span className="font-mono text-[11px] text-[#646B66]">{active.quote}</span>
              </div>

              <div className="space-y-5 p-5">
                <p className="text-xs leading-relaxed text-[#646B66]">{active.context}</p>

                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#646B66]">
                    Fields missing from floor message
                  </span>
                  <ul className="mt-2.5 divide-y divide-[#ECEEE9] border border-[#E5E7E2] bg-[#F8F8F6]">
                    {active.missingFields.map((field) => (
                      <li
                        key={field}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs text-[#111613]"
                      >
                        <Square className="h-3.5 w-3.5 shrink-0 text-[#9E3535]" aria-hidden="true" />
                        <span>{field}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE] p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#1C5D43]">
                    <CheckSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>RepairRadar structured work order draft</span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-[#111613]">{active.structured}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Editorial Copy + 3-Column Vague Messages */}
          <div className="space-y-6 lg:col-span-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#646B66]">
              THE PROBLEM
            </p>
            <h2 className="font-editorial text-3xl font-bold leading-[1.1] tracking-tight text-[#111613] sm:text-4xl">
              A vague message can delay a repair.
            </h2>
            <p className="text-base leading-relaxed text-[#646B66]">
              Most floor reports arrive under pressure with missing asset IDs, unclear symptoms, and
              no trade classification. RepairRadar extracts what matters, highlights missing context,
              and gets work moving before production stalls further.
            </p>

            <div className="grid gap-4 border-t border-[#E5E7E2] pt-5 sm:grid-cols-3">
              {VAGUE_REPORTS.map((item) => {
                const isSelected = item.id === active.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={cn(
                      'border-t-2 pt-2.5 text-left transition-colors',
                      isSelected
                        ? 'border-[#1C5D43] text-[#111613]'
                        : 'border-transparent text-[#646B66] hover:text-[#111613]'
                    )}
                  >
                    <span className="block text-sm font-medium">{item.quote}</span>
                    <span className="mt-1 block font-mono text-[10px] uppercase tracking-wider text-[#646B66]">
                      {isSelected ? 'Inspecting' : 'Select case'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
