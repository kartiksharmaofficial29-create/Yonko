import * as React from 'react';
import { cn } from '@/lib/utils';

const STEPS = [
  {
    id: 'report',
    title: 'Report',
    description: 'A worker or supervisor describes the fault in plain language and attaches photos.',
  },
  {
    id: 'review',
    title: 'Review',
    description: 'NLP extracts machine, component, symptoms, and impact for supervisor confirmation.',
  },
  {
    id: 'assign',
    title: 'Assign',
    description: 'Supervisors match internal technicians using skills, expertise, and current workload.',
  },
  {
    id: 'resolve',
    title: 'Resolve',
    description: 'Technicians log work progress and resolution notes until supervisor sign-off closes the ticket.',
  },
];

export function HowItWorksSection() {
  const [activeIdx, setActiveIdx] = React.useState(1);

  return (
    <section
      id="how-it-works"
      className="border-y border-[#E5E7E2] bg-[#F2F3EF] py-16 sm:py-24"
    >
      <div className="container">
        <div className="max-w-xl space-y-2.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#646B66]">
            HOW IT WORKS
          </p>
          <h2 className="font-editorial text-3xl font-bold tracking-tight text-[#111613] sm:text-4xl">
            One clear handoff at every step.
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, idx) => {
            const isActive = activeIdx === idx;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={cn(
                  'rounded-[6px] border-t-2 px-4 py-5 text-left transition-colors',
                  isActive
                    ? 'border-t-[#1C5D43] bg-[#E9F3EE] lg:border lg:border-[#E5E7E2] lg:border-t-2 lg:border-t-[#1C5D43] lg:bg-white'
                    : 'border-t-[#D1D5CE] bg-white/60 hover:bg-white lg:bg-transparent'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-editorial text-base font-semibold text-[#111613]">
                    {step.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#646B66]">0{idx + 1}</span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#646B66]">
                  {step.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
