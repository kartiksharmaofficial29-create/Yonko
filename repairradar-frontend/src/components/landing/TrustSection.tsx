export function TrustSection() {
  return (
    <section
      aria-label="Industrial Standards and Verified Outcomes"
      className="w-full bg-[#F8F8F6] border-b border-[#111613]/10"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-7 sm:py-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-8 items-center">
          <div className="border-l-2 border-[#111613] pl-3.5">
            <div className="text-[22px] sm:text-[26px] font-extrabold tracking-[-0.02em] text-[#111613]">
              −43%
            </div>
            <div className="text-[11px] sm:text-[12px] text-[#4A524D] font-medium">
              Unplanned Stoppages
            </div>
          </div>
          <div className="border-l-2 border-[#7A827D] pl-3.5">
            <div className="text-[22px] sm:text-[26px] font-extrabold tracking-[-0.02em] text-[#111613]">
              21-Day
            </div>
            <div className="text-[11px] sm:text-[12px] text-[#4A524D] font-medium">
              Advance Warning
            </div>
          </div>
          <div className="border-l-2 border-[#7A827D] pl-3.5">
            <div className="text-[22px] sm:text-[26px] font-extrabold tracking-[-0.02em] text-[#111613]">
              ISO 10816-3
            </div>
            <div className="text-[11px] sm:text-[12px] text-[#4A524D] font-medium">
              Compliant Vibration Severity
            </div>
          </div>
          <div className="border-l-2 border-[#111613] pl-3.5">
            <div className="text-[22px] sm:text-[26px] font-extrabold tracking-[-0.02em] text-[#111613]">
              Air-Gapped
            </div>
            <div className="text-[11px] sm:text-[12px] text-[#4A524D] font-medium">
              On-Prem &amp; Isolated Network Ready
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
