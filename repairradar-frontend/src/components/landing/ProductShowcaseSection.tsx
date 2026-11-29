import * as React from 'react';
import { animate } from 'animejs';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { cn, prefersReducedMotion } from '@/lib/utils';

type ShowcaseTabId =
  | 'new-report'
  | 'nlp-analysis'
  | 'structured-ticket'
  | 'technician-match'
  | 'resolution';

const SCREENS: Array<{ id: ShowcaseTabId; label: string; caption: string }> = [
  {
    id: 'new-report',
    label: 'New Fault Report',
    caption: 'Select machine asset, enter plain-language description, and attach up to 3 photos.',
  },
  {
    id: 'nlp-analysis',
    label: 'NLP Analysis',
    caption: 'Editable extraction fields with low-confidence alerts and mandatory review gate.',
  },
  {
    id: 'structured-ticket',
    label: 'Structured Ticket',
    caption: 'Confirmed work order dossier with 7 enforced lifecycle states.',
  },
  {
    id: 'technician-match',
    label: 'Technician Matching',
    caption: 'Transparent scoring based on skills, machine familiarity, and active queue.',
  },
  {
    id: 'resolution',
    label: 'Ticket Resolution',
    caption: 'Technician resolution notes verified by supervisor before ticket closure.',
  },
];

function ShowcaseFrame({ activeTab }: { activeTab: ShowcaseTabId }) {
  if (activeTab === 'new-report') {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-[8px] border border-[#E5E7E2] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#ECEEE9] pb-2.5 text-xs">
            <span className="font-medium text-[#111613]">Fault intake form</span>
            <span className="font-mono text-[10px] text-[#646B66]">SUPERVISOR</span>
          </div>
          <div>
            <span className="block text-[11px] text-[#646B66]">Machine asset</span>
            <div className="mt-1 rounded-[6px] border border-[#D1D5CE] bg-[#F8F8F6] px-3 py-2 text-xs font-medium text-[#111613]">
              CNC-02 · Haas VF-4 Vertical Machining Center
            </div>
          </div>
          <div>
            <span className="block text-[11px] text-[#646B66]">Description</span>
            <div className="mt-1 rounded-[6px] border border-[#D1D5CE] bg-[#F8F8F6] px-3 py-2 text-xs leading-relaxed text-[#111613]">
              CNC spindle making grinding noise. Production stopped since morning.
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="font-mono text-[11px] text-[#646B66]">2 / 3 evidence images</span>
            <span className="rounded-[6px] bg-[#1C5D43] px-3 py-1.5 text-xs font-medium text-white">
              Analyze Report
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[8px] border border-[#E5E7E2] bg-[#F8F8F6] p-5">
          <div className="space-y-2.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#646B66]">
              Evidence previews
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[6px] border border-[#E5E7E2] bg-white p-3 text-xs font-medium">
                spindle_housing.jpg
              </div>
              <div className="rounded-[6px] border border-[#E5E7E2] bg-white p-3 text-xs font-medium">
                alarm_display.png
              </div>
            </div>
          </div>
          <p className="mt-4 rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE] px-3 py-2 text-xs text-[#1C5D43]">
            NLP suggestions require supervisor confirmation before conversion.
          </p>
        </div>
      </div>
    );
  }

  if (activeTab === 'nlp-analysis') {
    return (
      <div className="space-y-4 rounded-[8px] border border-[#E5E7E2] bg-white p-5">
        <div className="rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE] px-3.5 py-2 text-xs text-[#1C5D43]">
          Structured fields parsed from the floor report. Review or edit before converting to a ticket.
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { k: 'Machine', v: 'CNC-02 · Haas VF-4' },
            { k: 'Component (Editable)', v: 'Spindle' },
            { k: 'Symptoms', v: 'Grinding noise' },
            { k: 'Production impact', v: 'Production stopped' },
            { k: 'Suggested category', v: 'Mechanical' },
            { k: 'Suggested priority', v: 'High' },
          ].map((item) => (
            <div key={item.k} className="rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] p-3">
              <span className="block text-[11px] text-[#646B66]">{item.k}</span>
              <span className="mt-1 block text-xs font-semibold text-[#111613]">{item.v}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'structured-ticket') {
    return (
      <div className="rounded-[8px] border border-[#E5E7E2] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7E2] pb-3">
          <div>
            <span className="font-mono text-[11px] text-[#646B66]">WO-1042</span>
            <h4 className="font-editorial text-base font-bold text-[#111613]">
              CNC-02 spindle grinding noise
            </h4>
          </div>
          <span className="rounded-[5px] border border-[#E3DFD3] bg-[#FAF9F5] px-2.5 py-1 text-xs font-medium text-[#5C4924]">
            Under Review
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4 text-xs">
          {[
            { k: '01 Original Report', v: 'Verbatim report + photos' },
            { k: '02 NLP Triage', v: 'Mechanical · High · Verified' },
            { k: '03 Technician Match', v: 'Ranked specialists ready' },
            { k: '04 Lifecycle', v: 'Reported → Review → Assigned' },
          ].map((block) => (
            <div key={block.k} className="rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] p-3">
              <span className="block font-medium text-[#646B66]">{block.k}</span>
              <span className="mt-1 block text-[#111613]">{block.v}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'technician-match') {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {[
          {
            name: 'Arjun Menon',
            rank: '#1 Recommended',
            score: 'Match Score: 92',
            skills: 'Spindle Alignment · CNC Mechanical',
            load: 'Available · 1 active ticket',
            primary: true,
          },
          {
            name: 'Marcus Bell',
            rank: '#2 Candidate',
            score: 'Match Score: 68',
            skills: 'PLC Ladder Logic · Servo Drives',
            load: 'Available · 0 active tickets',
            primary: false,
          },
        ].map((tech) => (
          <div
            key={tech.name}
            className={cn(
              'rounded-[8px] border bg-white p-4',
              tech.primary ? 'border-[#1C5D43]' : 'border-[#E5E7E2]'
            )}
          >
            <div className="flex items-center justify-between text-xs">
              <span className={tech.primary ? 'font-semibold text-[#1C5D43]' : 'text-[#646B66]'}>
                {tech.rank}
              </span>
              <span className="font-mono text-[#111613]">{tech.score}</span>
            </div>
            <p className="mt-2 font-editorial text-base font-bold text-[#111613]">{tech.name}</p>
            <p className="mt-1 text-xs text-[#646B66]">{tech.skills}</p>
            <div className="mt-3 flex items-center justify-between border-t border-[#ECEEE9] pt-3 text-xs">
              <span className="text-[#646B66]">{tech.load}</span>
              <span className="rounded-[5px] bg-[#1C5D43] px-2.5 py-1 font-medium text-white">
                Assign
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-[8px] border border-[#E5E7E2] bg-white p-5">
      <div className="flex items-center justify-between border-b border-[#E5E7E2] pb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#111613]">
          <CheckCircle2 className="h-4 w-4 text-[#1C5D43]" aria-hidden="true" />
          Resolution &amp; verification log
        </div>
        <span className="rounded-[5px] border border-[#C5DDD1] bg-[#E9F3EE] px-2.5 py-0.5 text-xs font-medium text-[#1C5D43]">
          Resolved
        </span>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[#646B66]">
        Replaced worn spindle angular-contact bearing pair, verified runout within tolerance, and
        completed 15-minute dry cycle test prior to supervisor ticket closure.
      </p>
    </div>
  );
}

export function ProductShowcaseSection() {
  const [activeTab, setActiveTab] = React.useState<ShowcaseTabId>('new-report');
  const stageRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!stageRef.current || prefersReducedMotion()) return;
    const anim = animate(stageRef.current, {
      opacity: [0.4, 1],
      translateY: [6, 0],
      duration: 280,
      ease: 'outCubic',
    });
    return () => {
      anim.revert();
    };
  }, [activeTab]);

  const activeMeta = SCREENS.find((s) => s.id === activeTab) ?? SCREENS[0];

  const getIcon = (id: ShowcaseTabId) => {
    switch (id) {
      case 'new-report':
        return FilePlus2;
      case 'nlp-analysis':
        return Sparkles;
      case 'structured-ticket':
        return ClipboardCheck;
      case 'technician-match':
        return UserCheck;
      case 'resolution':
        return AlertTriangle;
    }
  };

  return (
    <section
      id="platform"
      className="border-y border-[#E5E7E2] bg-[#F2F3EF] py-16 sm:py-20"
    >
      <div className="container">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#646B66]">
              PLATFORM WORKSPACE
            </p>
            <h2 className="font-editorial text-3xl font-bold tracking-tight text-[#111613]">
              Every screen built for clarity.
            </h2>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#646B66]">
            SAMPLE INTERFACE PREVIEW
          </span>
        </div>

        <div className="mt-8 overflow-hidden rounded-[10px] border border-[#E5E7E2] bg-[#F8F8F6]">
          <div
            role="tablist"
            aria-label="Interface modules"
            className="grid grid-cols-2 border-b border-[#E5E7E2] bg-white sm:grid-cols-5"
          >
            {SCREENS.map((screen) => {
              const Icon = getIcon(screen.id);
              const isSelected = activeTab === screen.id;
              return (
                <button
                  key={screen.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(screen.id)}
                  className={cn(
                    'flex items-center gap-2 border-b-2 px-4 py-3 text-left text-xs font-medium transition-colors',
                    isSelected
                      ? 'border-[#1C5D43] bg-[#E9F3EE]/50 text-[#1C5D43]'
                      : 'border-transparent text-[#646B66] hover:text-[#111613]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{screen.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6">
            <p className="mb-4 text-xs text-[#646B66]">{activeMeta.caption}</p>
            <div ref={stageRef}>
              <ShowcaseFrame activeTab={activeTab} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
