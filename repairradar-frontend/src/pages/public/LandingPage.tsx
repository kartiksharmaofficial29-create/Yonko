import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { HeroSection } from '@/components/landing/HeroSection';
import { ProblemSection } from '@/components/landing/ProblemSection';
import { HowItWorksSection } from '@/components/landing/HowItWorksSection';
import { TrustSection } from '@/components/landing/TrustSection';
import { FeaturesEditorialSection } from '@/components/landing/FeaturesEditorialSection';
import { ProductShowcaseSection } from '@/components/landing/ProductShowcaseSection';
import { RolesSection } from '@/components/landing/RolesSection';
import { FinalCtaSection } from '@/components/landing/FinalCtaSection';
import { LandingFooter } from '@/components/landing/LandingFooter';

export function LandingPage() {
  useDocumentTitle('Industrial Maintenance Intelligence');

  return (
    <div className="theme-light min-h-screen bg-[#F8F8F6] text-[#111613]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[6px] focus:bg-[#1C5D43] focus:px-3 py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <LandingNavbar />
      <main id="main-content">
        <HeroSection />
        <ProblemSection />
        <HowItWorksSection />
        <TrustSection />
        <FeaturesEditorialSection />
        <ProductShowcaseSection />
        <RolesSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
