import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { BrandWordmark } from '@/components/landing/LandingNavbar';

export function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="theme-light min-h-screen bg-[#F8F8F6] text-[#111613] lg:grid lg:grid-cols-12">
      {/* Left Clean Brand Panel */}
      <aside className="flex flex-col justify-between border-b border-[#E5E7E2] bg-[#F2F3EF] p-6 sm:p-10 lg:col-span-5 lg:border-b-0 lg:border-r">
        <div>
          <div className="flex items-center justify-between gap-4">
            <Link to="/" aria-label="Return to RepairRadar homepage">
              <BrandWordmark />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646B66] transition-colors hover:text-[#111613]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Homepage
            </Link>
          </div>

          <div className="mt-12 space-y-4 lg:mt-16">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C5D43]">
              {eyebrow}
            </p>
            <h1 className="font-editorial text-3xl font-bold leading-[1.08] tracking-tight text-[#111613]">
              {title}
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-[#646B66]">{subtitle}</p>
          </div>
        </div>

        <div className="mt-10 hidden space-y-3 border-t border-[#E5E7E2] pt-6 lg:block">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1C5D43]" aria-hidden="true" />
            <div className="space-y-1 text-xs text-[#646B66]">
              <p className="font-medium text-[#111613]">
                Human-Controlled Maintenance Intelligence
              </p>
              <p>
                NLP triage drafts are reviewed and confirmed by supervisors before work order
                creation or technician assignment.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Form Container */}
      <main className="flex items-center justify-center p-6 sm:p-10 lg:col-span-7">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
