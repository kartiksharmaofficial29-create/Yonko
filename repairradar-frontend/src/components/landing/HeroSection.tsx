import * as React from 'react';
import { Link } from 'react-router-dom';
import { animate, stagger } from 'animejs';
import { ArrowRight } from 'lucide-react';
import { AppButton } from '@/components/ui/AppButton';
import { prefersReducedMotion } from '@/lib/utils';
import { HeroTransformationStage } from './HeroTransformationStage';

export function HeroSection() {
  const heroRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    const root = heroRef.current;
    if (!root || prefersReducedMotion()) return;

    const targets = root.querySelectorAll('[data-hero-reveal="true"]');
    if (targets.length === 0) return;

    const anim = animate(targets, {
      opacity: [0, 1],
      translateY: [12, 0],
      duration: 500,
      delay: stagger(75),
      ease: 'outCubic',
    });

    return () => {
      anim.revert();
    };
  }, []);

  return (
    <section
      id="product"
      ref={heroRef}
      className="bg-[#F8F8F6] pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pt-20"
    >
      <div className="container">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Headline + CTA */}
          <div className="space-y-6 lg:col-span-5">
            <p
              data-hero-reveal="true"
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C5D43]"
            >
              INDUSTRIAL MAINTENANCE INTELLIGENCE
            </p>

            <h1
              data-hero-reveal="true"
              className="font-editorial text-4xl font-bold leading-[1.03] tracking-[-0.03em] text-[#111613] sm:text-5xl"
            >
              MAINTENANCE REQUESTS. MADE ACTIONABLE.
            </h1>

            <p
              data-hero-reveal="true"
              className="max-w-lg text-base leading-relaxed text-[#646B66]"
            >
              Turn vague machine fault reports into structured maintenance work orders. RepairRadar
              extracts equipment context with NLP, helps supervisors verify priorities, and
              simplifies internal technician assignment.
            </p>

            <div
              data-hero-reveal="true"
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <AppButton asChild variant="primary" size="lg">
                <Link to="/register">Request access</Link>
              </AppButton>

              <a
                href="#platform"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#111613] transition-colors hover:text-[#1C5D43]"
              >
                Explore the platform
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right Live Workflow Card */}
          <div data-hero-reveal="true" className="lg:col-span-7">
            <HeroTransformationStage />
          </div>
        </div>
      </div>
    </section>
  );
}
