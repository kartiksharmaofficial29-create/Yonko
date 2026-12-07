import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingFooter } from '@/components/landing/LandingFooter';

export function TermsPage() {
  useDocumentTitle('Terms & Conditions');

  return (
    <div className="wapol-page theme-light flex min-h-screen flex-col bg-[#F8F8F6] text-[#111613]">
      <LandingNavbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-7">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525A55] hover:text-[#111613]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to WAPOL Home
            </Link>
            <p className="mt-5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#525A55]">
              SERVICE AGREEMENT
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#111613] sm:text-4xl">
              Terms &amp; Conditions
            </h1>
            <p className="mt-2 text-xs text-[#646B66]">
              Last updated: December 7, 2026
            </p>
          </div>

          <div className="space-y-6 rounded-[10px] border border-[#E5E7EB] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#374151] shadow-[0_1px_3px_rgba(17,22,19,0.03)]">
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                1. Human-Controlled Maintenance Authority
              </h2>
              <p>
                WAPOL is an industrial maintenance coordination and triage workflow platform. Automated
                fault extraction, category suggestions, and technician matching scores are advisory
                tools only. Authorized plant supervisors and administrators retain sole
                responsibility for reviewing, editing, confirming, and approving work orders prior
                to physical dispatch.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                2. Workplace Safety &amp; Lockout/Tagout (LOTO) Compliance
              </h2>
              <p>
                WAPOL does not directly actuate factory machinery or replace physical lockout/tagout
                procedures. Maintenance personnel must independently verify mechanical isolation,
                zero-energy state, and site safety compliance before servicing equipment.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                3. Workspace Registration &amp; Role Boundaries
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  Public workspace registration creates an isolated company tenant and assigns an
                  initial Company Admin account. Supervisor and Technician accounts are provisioned
                  exclusively by authorized Company Admins.
                </li>
                <li>
                  Google OAuth sign-in is restricted to verified Company Admin accounts on the Admin
                  Portal. Supervisors and Technicians authenticate via the Field Portal using
                  credentials issued by their organization.
                </li>
                <li>
                  Users must safeguard credentials, avoid credential sharing, and access
                  diagnostic knowledge-base procedures strictly within their operational scope.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                4. Acceptable Use &amp; Security Conduct
              </h2>
              <p>
                You agree not to upload executable payloads, unrelated files, probe or bypass tenant
                isolation or role permissions, attempt automated scraping or rate-limit abuse, or
                disrupt platform APIs and connected services.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                5. Limitation of Liability
              </h2>
              <p>
                Because inspection verification, safety isolation, and repair execution remain under
                direct customer operator control, WAPOL is provided on an operational support basis
                and is not liable for equipment damage, unscheduled downtime, or plant incidents
                resulting from bypassed review gates or site safety protocols.
              </p>
            </section>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
