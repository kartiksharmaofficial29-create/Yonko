import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingFooter } from '@/components/landing/LandingFooter';

export function TermsPage() {
  useDocumentTitle('Terms & Conditions');

  return (
    <div className="theme-light flex min-h-screen flex-col bg-[#F8F8F6] text-[#111613]">
      <LandingNavbar />

      <main className="container flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl space-y-8">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646B66] hover:text-[#111613]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Homepage
            </Link>
            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C5D43]">
              OPERATIONAL AGREEMENT
            </p>
            <h1 className="mt-2 font-editorial text-3xl font-bold tracking-tight text-[#111613] sm:text-4xl">
              Terms &amp; Conditions
            </h1>
            <p className="mt-2 font-mono text-xs text-[#646B66]">
              Effective date: November 27, 2026
            </p>
          </div>

          <div className="space-y-6 rounded-[8px] border border-[#E5E7E2] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#383F3A]">
            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                1. Human-Controlled Maintenance Authority
              </h2>
              <p>
                RepairRadar is an operational workflow and maintenance-intelligence tool. Automated
                text parsing produces advisory field suggestions only and does not constitute a
                confirmed mechanical, electrical, hydraulic, or safety diagnosis. Authorized plant
                supervisors retain sole responsibility for reviewing, editing, confirming, and
                converting fault reports into maintenance work orders.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                2. No Autonomous Dispatch
              </h2>
              <p>
                RepairRadar does not automatically dispatch technicians or override lockout/tagout
                (LOTO) procedures. Supervisors must manually select and assign technicians and verify
                on-site safety compliance prior to repair work.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                3. Accounts &amp; Role Boundaries
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  Public registration creates a Supervisor account only. Technician accounts and
                  additional Administrator accounts are provisioned exclusively by authorized plant
                  administrators.
                </li>
                <li>
                  Users must safeguard account credentials and use diagnostic knowledge-base
                  checklists strictly if authorized as qualified maintenance personnel.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                4. Acceptable Use
              </h2>
              <p>
                You agree not to upload unrelated files, attempt unauthorized privilege escalation,
                circumvent role guards, or interfere with connected backend services.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                5. Limitation of Liability
              </h2>
              <p>
                Because maintenance decisions, safety isolation, and physical repairs remain under
                human operator supervision, RepairRadar is not liable for equipment damage,
                production downtime, or workplace incidents resulting from unverified triage data
                or bypassed safety checklists.
              </p>
            </section>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
