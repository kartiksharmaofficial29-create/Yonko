import { ClipboardCheck, Eye, History, UserCheck } from 'lucide-react';

const CAPABILITIES = [
  {
    icon: ClipboardCheck,
    title: 'Structured triage',
    description:
      'Convert unstructured floor messages into machine, component, symptom, and production-impact fields.',
  },
  {
    icon: UserCheck,
    title: 'Technician matching',
    description:
      'Rank internal specialists by trade skills, machine expertise, availability, and active workload.',
  },
  {
    icon: Eye,
    title: 'Human oversight',
    description:
      'Supervisors review and edit NLP recommendations before any work order is created or assigned.',
  },
  {
    icon: History,
    title: 'Operational memory',
    description:
      'Maintain a complete audit trail of original reports, assignments, work notes, and verified resolutions.',
  },
];

export function FeaturesEditorialSection() {
  return (
    <section className="bg-[#F8F8F6] py-16 sm:py-24">
      <div className="container">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="space-y-3 lg:col-span-5">
            <h2 className="font-editorial text-3xl font-bold leading-[1.1] tracking-tight text-[#111613] sm:text-4xl">
              Built for the decisions between failure and fix.
            </h2>
            <p className="text-sm leading-relaxed text-[#646B66]">
              Designed for factory teams who need clear accountability rather than opaque
              automation.
            </p>
          </div>

          <div className="divide-y divide-[#E5E7E2] border-t border-[#E5E7E2] lg:col-span-7">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-4 py-5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE] text-[#1C5D43]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-editorial text-base font-semibold text-[#111613]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#646B66]">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
