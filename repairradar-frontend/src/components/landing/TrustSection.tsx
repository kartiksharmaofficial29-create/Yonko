import { DarkPanelTelemetryField } from './ThreeBackdrop';

export function TrustSection() {
  return (
    <section className="bg-[#F8F8F6] py-14 sm:py-20">
      <div className="container">
        <div className="relative overflow-hidden rounded-[8px] bg-[#111613] p-7 text-[#F2F3EF] sm:p-12">
          <DarkPanelTelemetryField />

          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy */}
            <div className="space-y-4 lg:col-span-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6EE7B7]">
                HUMAN-REVIEWED GOVERNANCE
              </p>
              <h2 className="font-editorial text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
                Structure without taking control.
              </h2>
              <p className="text-sm leading-relaxed text-[#A3AAA5]">
                NLP generates draft suggestions, not confirmed diagnoses. Supervisors review
                extracted fields, approve categories and priorities, and assign technicians manually
                with zero automatic dispatch.
              </p>
            </div>

            {/* Right Structured Dark Preview */}
            <div className="lg:col-span-7">
              <div className="rounded-[6px] border border-[#2B322D] bg-[#181C19] p-5">
                <p className="border-b border-[#262C27] pb-3.5 text-xs text-[#D1D5CE]">
                  &ldquo;CNC spindle making grinding noise. Production stopped since morning.&rdquo;
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <span className="block font-mono text-[10px] uppercase text-[#8A918C]">
                      Machine
                    </span>
                    <span className="mt-1 block text-xs font-medium text-white">
                      CNC-02 · Haas VF-4
                    </span>
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] uppercase text-[#8A918C]">
                      Component
                    </span>
                    <span className="mt-1 block text-xs font-medium text-white">Spindle</span>
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] uppercase text-[#8A918C]">
                      Category
                    </span>
                    <span className="mt-1 block text-xs font-medium text-white">Mechanical</span>
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] uppercase text-[#8A918C]">
                      Priority
                    </span>
                    <span className="mt-1 block text-xs font-medium text-[#E5E7E2]">High</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="block font-mono text-[10px] uppercase text-[#8A918C]">
                      Status
                    </span>
                    <span className="mt-1 inline-block rounded-[4px] border border-[#34D399]/30 bg-[#1C5D43]/30 px-2 py-0.5 text-[11px] font-medium text-[#6EE7B7]">
                      Requires supervisor review
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
