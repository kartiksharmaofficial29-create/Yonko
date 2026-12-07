const PROBLEMS = [
  {
    code: '01 // FAILURE MODE',
    title: 'Unplanned Stoppages',
    description:
      'Unexpected bearing seizures and gearbox failures halt entire production lines mid-shift.',
    image: '/problem-stoppages.webp',
    alt: 'Industrial CNC machining center halted on the factory floor with warning beacon lit',
  },
  {
    code: '02 // PREVENTIVE WASTE',
    title: 'Blind Spindle & Drive Wear',
    description:
      'Running assets on fixed calendar intervals wastes usable parts or misses early mechanical fatigue.',
    image: '/problem-spindle.webp',
    alt: 'Close-up of a precision CNC spindle shaft, helical drive gear, and tapered roller bearing assembly',
  },
  {
    code: '03 // SILOED RECORDS',
    title: 'Scattered Shift Logs',
    description:
      'Vibration readings, oil checks, and PLC fault codes sit trapped across separate clipboards and terminals.',
    image: '/problem-logs.webp',
    alt: 'Factory maintenance workbench with industrial HMI terminal, pressure gauges, and paper shift checklists',
  },
] as const;

export function ProblemSection() {
  return (
    <section
      id="problem-section"
      className="w-full bg-[#111613] text-[#F8F8F6] border-t border-white/10"
    >
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-white/15">
        {PROBLEMS.map((problem) => (
          <a
            key={problem.code}
            href="#how-it-works-section"
            className="category-item group flex items-center justify-between px-4 sm:px-7 xl:px-9 py-6 sm:py-8 xl:py-9 hover:bg-[#171E1A] transition-colors"
          >
            <div className="w-[92px] sm:w-[120px] xl:w-[138px] h-[76px] sm:h-[88px] xl:h-[96px] flex-shrink-0 overflow-hidden rounded-[2px] border border-white/15 bg-[#1B211E]">
              <img
                src={problem.image}
                alt={problem.alt}
                loading="lazy"
                className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-105"
              />
            </div>
            <div className="flex-1 pl-4 sm:pl-6">
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9AA39E] mb-1">
                {problem.code}
              </span>
              <h2 className="text-[14px] sm:text-[15px] font-semibold text-[#F8F8F6] tracking-[0.01em] mb-1.5">
                {problem.title}
              </h2>
              <p className="text-[12px] text-[#A2ABA6] leading-[1.45] mb-2">
                {problem.description}
              </p>
              <span className="cat-arrow inline-block text-[#A0A8A3] group-hover:text-white text-[17px] leading-none font-light">
                →
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
