import { FeaturesEditorialSection } from './FeaturesEditorialSection';
import type { WapolModalType } from './HeroSection';

export interface WapolModuleItem {
  tag: string;
  title: string;
  description: string;
  spec: string;
  image: string;
  alt: string;
  contained?: boolean;
}

export const WAPOL_MODULES: WapolModuleItem[] = [
  {
    tag: 'TRIAXIAL ACCELEROMETER',
    title: 'Triaxial Accelerometer Node',
    description: 'Triaxial accelerometer & spectrum tracking',
    spec: 'OPC-UA · 25.6 KHZ FFT',
    image:
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
    alt: 'Triaxial Accelerometer Node mounted on industrial machinery',
  },
  {
    tag: 'BEARING & SPINDLE DIAGNOSTICS',
    title: 'Bearing & Spindle Diagnostics',
    description: 'High-speed bearing temp & runout monitor',
    spec: 'ISO 10816-3 · 0–18 KHZ',
    image:
      'https://images.unsplash.com/photo-1537462715879-360eeb61a0ad?auto=format&fit=crop&w=800&q=80',
    alt: 'Precision industrial roller bearing assembly for spindle diagnostics',
    contained: true,
  },
  {
    tag: 'ELECTRICAL SIGNATURE',
    title: 'Electrical Current Signature',
    description: 'Three-phase load & rotor bar diagnostics',
    spec: 'MODBUS TCP · 3-PHASE',
    image:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
    alt: 'Electrical Current Signature hardware and bus telemetry',
  },
  {
    tag: 'WORK-ORDER BRIDGE',
    title: 'CMMS Work Order Bridge',
    description: 'SAP PM, Maximo & Fiix work-order bridge',
    spec: 'REST / WEBHOOK SYNC',
    image:
      'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
    alt: 'CMMS Work Order Bridge industrial gateway rack',
  },
];

export function ProductShowcaseSection({
  onOpenModal,
  onViewAll,
}: {
  onOpenModal?: (type: WapolModalType) => void;
  onViewAll?: () => void;
}) {
  return (
    <section id="showcase-section" className="w-full bg-[#F8F8F6] py-12 sm:py-16 lg:py-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 sm:mb-8 gap-4">
          <div>
            <span className="block font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#525A55] mb-1.5">
              MODULAR TELEMETRY &amp; WORKFLOW SYSTEM
            </span>
            <h2 className="text-[18px] sm:text-[22px] lg:text-[24px] font-bold uppercase tracking-[0.01em] text-[#111613]">
              MONITORING MODULES
            </h2>
          </div>
          <div className="flex items-center space-x-5">
            <button
              type="button"
              onClick={() => onOpenModal?.('architecture')}
              className="text-[12px] font-medium text-[#111613] hover:underline cursor-pointer"
            >
              Inspect Architecture
            </button>
            <button
              type="button"
              onClick={() => onViewAll?.()}
              className="text-[12px] sm:text-[13px] font-medium text-[#111613] border-b border-[#111613] pb-0.5 hover:text-[#525A55] hover:border-[#525A55] transition-colors cursor-pointer"
            >
              View all modules →
            </button>
          </div>
        </div>

        <FeaturesEditorialSection />

        <div id="product-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {WAPOL_MODULES.map((mod) => (
            <article
              key={mod.title}
              className="product-card bg-white border border-[#E4E4DF] p-3.5 sm:p-4 flex flex-col justify-between"
            >
              <div
                className={
                  mod.contained
                    ? 'w-full aspect-[1.08/1] bg-[#EFEFEA] border border-[#E2E2DC] relative overflow-hidden p-4 flex items-center justify-center'
                    : 'w-full aspect-[1.08/1] bg-[#EFEFEA] border border-[#E2E2DC] relative overflow-hidden'
                }
              >
                <img
                  src={mod.image}
                  alt={mod.alt}
                  className={
                    mod.contained
                      ? 'machine-art max-w-full max-h-full w-auto h-auto object-contain object-center grayscale contrast-110'
                      : 'machine-art w-full h-full object-cover grayscale contrast-110'
                  }
                />
              </div>
              <div className="pt-4">
                <span className="block font-mono-tech text-[10px] text-[#525A55] uppercase tracking-[0.12em] mb-1">
                  {mod.tag}
                </span>
                <h3 className="text-[13px] sm:text-[14px] font-semibold text-[#111613] mb-1">
                  {mod.title}
                </h3>
                <p className="text-[11px] text-[#525A55] mb-2.5">{mod.description}</p>
                <div className="pt-2 border-t border-[#F0F0EC]">
                  <span className="text-[11px] font-semibold text-[#111613] font-mono-tech tracking-[0.06em]">
                    {mod.spec}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
