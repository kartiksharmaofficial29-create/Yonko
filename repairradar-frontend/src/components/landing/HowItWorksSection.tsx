import type { WapolModalType } from './HeroSection';

export function HowItWorksSection({
  onOpenModal,
}: {
  onOpenModal?: (type: WapolModalType) => void;
}) {
  return (
    <section
      id="how-it-works-section"
      className="relative w-full bg-[#C6C8C5] overflow-hidden min-h-[430px] sm:min-h-[490px] lg:min-h-[540px] flex items-center"
    >
      <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="max-w-[540px]">
          <span className="inline-block font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#3B433E] mb-2">
            WORKFLOW // CONDITION MONITORING
          </span>
          <h2 className="text-[30px] sm:text-[38px] lg:text-[42px] font-bold uppercase leading-[1.06] tracking-[-0.015em] text-[#111613]">
            PRECISION IN
            <br />
            EVERY ASSET
          </h2>
          <p className="mt-2.5 text-[13px] sm:text-[14px] font-medium text-[#262E29]">
            Continuous condition monitoring built for CNC cells, presses, and robotics.
          </p>

          <div className="mt-5 space-y-3 border-l-2 border-[#111613] pl-4">
            <div>
              <p className="text-[12px] sm:text-[13px] font-bold text-[#111613]">
                01. Sensor &amp; PLC Acquisition
              </p>
              <p className="text-[12px] text-[#353D38] leading-[1.45]">
                Collect triaxial vibration, current draw, and spindle temperature directly via OPC-UA and Modbus.
              </p>
            </div>
            <div>
              <p className="text-[12px] sm:text-[13px] font-bold text-[#111613]">
                02. Harmonic &amp; Envelope Analysis
              </p>
              <p className="text-[12px] text-[#353D38] leading-[1.45]">
                Isolate inner-race bearing defects, shaft misalignment, and rotor imbalance against ISO 10816 limits.
              </p>
            </div>
            <div>
              <p className="text-[12px] sm:text-[13px] font-bold text-[#111613]">
                03. Automated Work Orders
              </p>
              <p className="text-[12px] text-[#353D38] leading-[1.45]">
                Trigger prioritized SAP PM or Maximo maintenance tickets before mechanical failure occurs.
              </p>
            </div>
          </div>

          <div className="mt-7 sm:mt-8">
            <button
              type="button"
              onClick={() => onOpenModal?.('architecture')}
              className="btn-sharp bg-[#111613] text-white text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] px-6 sm:px-7 py-3.5 sm:py-4 cursor-pointer"
            >
              INSPECT ARCHITECTURE
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
