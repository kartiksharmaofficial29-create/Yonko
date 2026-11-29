import { Link } from 'react-router-dom';
import { BrandWordmark } from './LandingNavbar';

export function LandingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E5E7E2] bg-[#F8F8F6] text-[#646B66]">
      <div className="container flex flex-col justify-between gap-6 py-10 md:flex-row md:items-center">
        <div className="space-y-1.5">
          <BrandWordmark />
          <p className="text-xs text-[#646B66]">
            Industrial maintenance intelligence · Human-reviewed work orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <a href="#product" className="hover:text-[#111613]">
            Product
          </a>
          <a href="#how-it-works" className="hover:text-[#111613]">
            How It Works
          </a>
          <a href="#platform" className="hover:text-[#111613]">
            Platform
          </a>
          <Link to="/privacy" className="hover:text-[#111613]">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-[#111613]">
            Terms &amp; Conditions
          </Link>
          <Link to="/login" className="hover:text-[#111613]">
            Log in
          </Link>
          <span className="font-mono text-[11px] text-[#8A918C]">© {currentYear} RepairRadar</span>
        </div>
      </div>
    </footer>
  );
}
