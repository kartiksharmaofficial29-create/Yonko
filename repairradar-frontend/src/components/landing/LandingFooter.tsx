import { Link } from 'react-router-dom';
import type { WapolModalType } from './HeroSection';

export function LandingFooter({
  onOpenModal,
}: {
  onOpenModal?: (type: WapolModalType) => void;
}) {
  return (
    <footer className="w-full bg-[#111613] text-[#9AA39E] border-t border-white/10 py-10 sm:py-12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <div className="flex items-center space-x-2.5">
            <span className="brand-logo text-[#F8F8F6] text-[20px] tracking-[0.08em]">
              WAPOL
            </span>
            <span className="text-[11px] font-mono-tech tracking-[0.1em] text-[#9AA39E]">
              Industrial Maintenance Intelligence
            </span>
          </div>
          <p className="text-[12px] text-[#7E8782] mt-2">
            ISO 10816 Vibration Monitoring, Spindle Telemetry &amp; Automated CMMS Dispatch.
          </p>
          <p className="text-[11px] text-[#6B7280] mt-1.5">
            &copy; {new Date().getFullYear()} WAPOL Operations Platform.
          </p>
        </div>
        <div className="flex flex-wrap gap-6 text-[12px] text-[#B8C0BB]">
          <Link to="/#problem-section" className="hover:text-white transition-colors">
            Problem
          </Link>
          <Link to="/#how-it-works-section" className="hover:text-white transition-colors">
            How It Works
          </Link>
          <Link to="/#showcase-section" className="hover:text-white transition-colors">
            Workflows
          </Link>
          <Link to="/#roles-section" className="hover:text-white transition-colors">
            Roles
          </Link>
          <Link to="/privacy" className="hover:text-white transition-colors">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-white transition-colors">
            Terms &amp; Conditions
          </Link>
          {onOpenModal && (
            <button
              type="button"
              onClick={() => onOpenModal('audit')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Request Plant Audit
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
