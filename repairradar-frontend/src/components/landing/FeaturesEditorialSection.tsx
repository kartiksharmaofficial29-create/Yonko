export function FeaturesEditorialSection() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E2E2DC] bg-white mb-6 sm:mb-8 divide-y md:divide-y-0 md:divide-x divide-[#E2E2DC]">
      <div className="p-4 sm:p-5">
        <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#525A55] font-semibold">
          01 // PIEZOELECTRIC HARDWARE
        </span>
        <p className="text-[13px] font-semibold text-[#111613] mt-1">
          Continuous Triaxial Sensing
        </p>
        <p className="text-[12px] text-[#525A55] mt-1">
          High-frequency accelerometers mounted directly on spindle housings and motor end-bells.
        </p>
      </div>
      <div className="p-4 sm:p-5">
        <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#525A55] font-semibold">
          02 // READ-ONLY FIELD BUS
        </span>
        <p className="text-[13px] font-semibold text-[#111613] mt-1">
          Direct PLC &amp; SCADA Bridge
        </p>
        <p className="text-[12px] text-[#525A55] mt-1">
          Read cycle counts, load torque, and spindle RPM without disrupting existing machine controls.
        </p>
      </div>
      <div className="p-4 sm:p-5">
        <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#525A55] font-semibold">
          03 // SERIALIZED ASSET LEDGER
        </span>
        <p className="text-[13px] font-semibold text-[#111613] mt-1">
          Root-Cause Fault History
        </p>
        <p className="text-[12px] text-[#525A55] mt-1">
          Archive FFT spectra, lubrication intervals, and repair logs per serial number.
        </p>
      </div>
    </div>
  );
}
