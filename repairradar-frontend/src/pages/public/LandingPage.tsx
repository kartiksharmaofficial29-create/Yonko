import * as React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import '@/components/landing/wapol.css';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { HeroSection, type WapolModalType } from '@/components/landing/HeroSection';
import { ProblemSection } from '@/components/landing/ProblemSection';
import { HowItWorksSection } from '@/components/landing/HowItWorksSection';
import { TrustSection } from '@/components/landing/TrustSection';
import { ProductShowcaseSection } from '@/components/landing/ProductShowcaseSection';
import { RolesSection } from '@/components/landing/RolesSection';
import { FinalCtaSection } from '@/components/landing/FinalCtaSection';
import { LandingFooter } from '@/components/landing/LandingFooter';

export function LandingPage() {
  useDocumentTitle('WAPOL | Industrial Maintenance Intelligence');
  const { pathname } = useLocation();
  const loginOpen = /^\/login\/?$/i.test(pathname);

  const [activeModal, setActiveModal] = React.useState<WapolModalType | null>(null);
  const [auditName, setAuditName] = React.useState('');
  const [auditEmail, setAuditEmail] = React.useState('');

  React.useEffect(() => {
    if (loginOpen) {
      setActiveModal(null);
      if (typeof window !== 'undefined' && window.scrollY > 0 && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0 });
      }
    }
  }, [loginOpen]);

  React.useEffect(() => {
    if (!activeModal || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModal]);

  const handleViewAllModules = () => {
    toast.info('Showing all 4 condition monitoring hardware & gateway modules');
  };

  return (
    <div
      className={`wapol-page theme-light min-h-screen bg-[#F8F8F6] text-[#111613] ${
        loginOpen ? 'wapol-login-open' : ''
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[6px] focus:bg-[#111613] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <LandingNavbar loginOpen={loginOpen} />

      <main id="main-content">
        <HeroSection loginOpen={loginOpen} onOpenModal={setActiveModal} />
        <div hidden={loginOpen}>
          <ProblemSection />
          <HowItWorksSection onOpenModal={setActiveModal} />
          <TrustSection />
          <ProductShowcaseSection
            onOpenModal={setActiveModal}
            onViewAll={handleViewAllModules}
          />
          <RolesSection onOpenModal={setActiveModal} />
          <FinalCtaSection onOpenModal={setActiveModal} />
        </div>
      </main>

      <div hidden={loginOpen}>
        <LandingFooter onOpenModal={setActiveModal} />
      </div>

      <Outlet />

      {/* Interactive WAPOL Modals */}
      {activeModal && (
        <div
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 bg-[#111613]/65 backdrop-blur-[2px] z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#F8F8F6] w-full max-w-[470px] max-h-[90vh] overflow-y-auto p-5 sm:p-8 shadow-2xl border border-[#D4D4CE] relative text-[#111613]"
          >
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-3 right-3 inline-flex h-10 w-10 items-center justify-center text-[#5A625D] hover:text-[#111613] text-[18px] leading-none cursor-pointer"
              aria-label="Close modal"
            >
              ✕
            </button>

            {activeModal === 'architecture' && (
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#525A55] font-semibold">
                  PLANT NETWORK TOPOLOGY
                </span>
                <h3 className="text-[16px] font-bold uppercase tracking-[0.03em] mt-1 mb-3">
                  Sensor-to-CMMS Architecture
                </h3>
                <div className="space-y-2.5 text-[12px] text-[#353D38] leading-[1.5]">
                  <p>
                    <strong className="text-[#111613]">Layer 1 (Field Acquisition):</strong>{' '}
                    Piezoelectric triaxial accelerometers + read-only Fanuc FOCAS, Siemens S7, and
                    Modbus TCP polling.
                  </p>
                  <p>
                    <strong className="text-[#111613]">Layer 2 (Local Historian &amp; FFT):</strong>{' '}
                    On-prem DIN-rail collector evaluating ISO 10816-3 RMS limits and BPFO/BPFI
                    bearing harmonics.
                  </p>
                  <p>
                    <strong className="text-[#111613]">Layer 3 (CMMS Work Orders):</strong> Direct
                    REST / OPC-UA triggers to SAP PM, IBM Maximo, and Fiix.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('audit')}
                  className="mt-5 w-full bg-[#111613] hover:bg-[#2B302D] text-white text-[11px] font-semibold uppercase tracking-[0.14em] py-3.5 cursor-pointer transition-colors"
                >
                  Request Wiring &amp; Protocol Spec
                </button>
              </div>
            )}

            {activeModal === 'audit' && (
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#525A55] font-semibold">
                  ON-SITE FIELD SURVEY
                </span>
                <h3 className="text-[16px] font-bold uppercase tracking-[0.03em] mt-1 mb-2">
                  Request Plant Audit
                </h3>
                <p className="text-[12px] text-[#525A55] mb-4">
                  Our field reliability engineers will walk your critical cells and deliver an ISO
                  10816 sensor placement plan.
                </p>
                <input
                  type="text"
                  value={auditName}
                  onChange={(e) => setAuditName(e.target.value)}
                  placeholder="Full Name & Plant Role"
                  className="w-full bg-white border border-[#C8C8C0] px-3.5 py-3 text-[13px] mb-3 focus:outline-none focus:border-[#111613]"
                />
                <input
                  type="email"
                  value={auditEmail}
                  onChange={(e) => setAuditEmail(e.target.value)}
                  placeholder="Work Email"
                  className="w-full bg-white border border-[#C8C8C0] px-3.5 py-3 text-[13px] mb-4 focus:outline-none focus:border-[#111613]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    setAuditName('');
                    setAuditEmail('');
                    toast.success(
                      'Plant audit request logged. Field engineering team will respond within 4 hours.'
                    );
                  }}
                  className="w-full bg-[#111613] hover:bg-[#2B302D] text-white text-[11px] font-semibold uppercase tracking-[0.14em] py-3.5 cursor-pointer transition-colors"
                >
                  Confirm Audit Request
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
