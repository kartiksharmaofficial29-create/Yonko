import type { WapolModalType } from './HeroSection';

export function RolesSection({
  onOpenModal,
}: {
  onOpenModal?: (type: WapolModalType) => void;
}) {
  return (
    <section
      id="roles-section"
      className="w-full bg-[#EFEFEA] border-t border-[#111613]/10 py-12 sm:py-16"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
          <div>
            <span className="block font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#525A55] mb-1.5">
              SHOP FLOOR &amp; RELIABILITY OPERATIONS
            </span>
            <h2 className="text-[18px] sm:text-[22px] lg:text-[24px] font-bold uppercase tracking-[0.01em] text-[#111613]">
              BUILT FOR PLANT TEAMS
            </h2>
          </div>
          <span className="text-[12px] text-[#4A524D] font-mono-tech">
            ROLE-SPECIFIC TELEMETRY &amp; ESCALATION
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          <div className="bg-[#F8F8F6] border border-[#DCDCD5] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono-tech text-[11px] font-semibold text-[#525A55]">
                  TEAM // 01
                </span>
                <span className="w-2 h-2 bg-[#111613]" />
              </div>
              <h3 className="text-[16px] font-bold uppercase text-[#111613] mb-2">
                Plant Managers
              </h3>
              <p className="text-[13px] text-[#3B433E] leading-[1.55]">
                Track line-by-line OEE availability, mean time between failures, and maintenance
                turnaround across shifts.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E2E2DC] flex items-center justify-between gap-2 text-[11px] font-mono-tech text-[#111613]">
              <span className="min-w-0">KPI: +11.4% OEE AVAILABILITY</span>
              <button
                type="button"
                onClick={() => onOpenModal?.('audit')}
                className="text-[#111613] font-semibold whitespace-nowrap shrink-0 hover:underline cursor-pointer"
              >
                BRIEFING →
              </button>
            </div>
          </div>

          <div className="bg-[#F8F8F6] border border-[#DCDCD5] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono-tech text-[11px] font-semibold text-[#525A55]">
                  TEAM // 02
                </span>
                <span className="w-2 h-2 bg-[#525A55]" />
              </div>
              <h3 className="text-[16px] font-bold uppercase text-[#111613] mb-2">
                Reliability Engineers
              </h3>
              <p className="text-[13px] text-[#3B433E] leading-[1.55]">
                Inspect waterfall FFT spectra, bearing fault frequencies (BPFO/BPFI), and
                lubrication degradation curves.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E2E2DC] flex items-center justify-between gap-2 text-[11px] font-mono-tech text-[#111613]">
              <span className="min-w-0">KPI: ISO 10816-3 BASELINES</span>
              <button
                type="button"
                onClick={() => onOpenModal?.('architecture')}
                className="text-[#111613] font-semibold whitespace-nowrap shrink-0 hover:underline cursor-pointer"
              >
                SPECTRA →
              </button>
            </div>
          </div>

          <div className="bg-[#F8F8F6] border border-[#DCDCD5] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono-tech text-[11px] font-semibold text-[#525A55]">
                  TEAM // 03
                </span>
                <span className="w-2 h-2 bg-[#111613]" />
              </div>
              <h3 className="text-[16px] font-bold uppercase text-[#111613] mb-2">
                Maintenance Technicians
              </h3>
              <p className="text-[13px] text-[#3B433E] leading-[1.55]">
                Receive clear parts lists, torque specs, and lockout-tagout checklists right at the
                machine panel.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E2E2DC] flex items-center justify-between gap-2 text-[11px] font-mono-tech text-[#111613]">
              <span className="min-w-0">KPI: −52% MEAN REPAIR TIME</span>
              <button
                type="button"
                onClick={() => onOpenModal?.('architecture')}
                className="text-[#111613] font-semibold whitespace-nowrap shrink-0 hover:underline cursor-pointer"
              >
                WORKFLOW →
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
