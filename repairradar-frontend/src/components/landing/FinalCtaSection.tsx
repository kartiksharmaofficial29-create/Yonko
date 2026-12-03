import type { WapolModalType } from './HeroSection';

export function FinalCtaSection({
  onOpenModal,
}: {
  onOpenModal?: (type: WapolModalType) => void;
}) {
  return (
    <section className="w-full bg-[#E9E9E6] text-[#111613] border-t border-[#111613]/15 py-14 sm:py-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div className="max-w-[660px]">
          <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#3B433E] border-b border-[#111613]/25 pb-2 inline-block mb-3.5">
            COMMISSIONED IN UNDER 2 DAYS · ZERO PLC DOWNTIME
          </p>
          <h2 className="text-[28px] sm:text-[36px] lg:text-[42px] font-extrabold uppercase leading-[1.06] tracking-[-0.02em] text-[#111613]">
            KEEP EVERY SPINDLE RUNNING ON SCHEDULE
          </h2>
          <p className="mt-3 text-[13px] sm:text-[14px] text-[#3B433E] leading-[1.55]">
            Deploy condition monitoring across your critical machines in under two days with zero
            PLC downtime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          <button
            type="button"
            onClick={() => onOpenModal?.('audit')}
            className="btn-sharp bg-[#111613] hover:bg-[#2B302D] text-white text-[11px] font-semibold uppercase tracking-[0.14em] px-7 py-4 cursor-pointer"
          >
            REQUEST PLANT AUDIT
          </button>
          <button
            type="button"
            onClick={() => onOpenModal?.('architecture')}
            className="btn-sharp bg-[#F8F8F6] border border-[#111613]/30 hover:border-[#111613] text-[#111613] text-[11px] font-semibold uppercase tracking-[0.14em] px-6 py-4 cursor-pointer"
          >
            INSPECT ARCHITECTURE
          </button>
        </div>
      </div>
    </section>
  );
}
