import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingFooter } from '@/components/landing/LandingFooter';

export function PrivacyPolicyPage() {
  useDocumentTitle('Privacy Policy');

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
              LEGAL DOCUMENTATION
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#111613] sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-2 text-xs text-[#646B66]">
              Last updated: December 7, 2026
            </p>
          </div>

          <div className="space-y-6 rounded-[10px] border border-[#E5E7EB] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#374151] shadow-[0_1px_3px_rgba(17,22,19,0.03)]">
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                1. Scope and Controller Relationship
              </h2>
              <p>
                WAPOL processes industrial maintenance records and workspace account information on
                behalf of your registered manufacturing organization. Access to all tenant data is
                strictly isolated per company workspace and governed by server-enforced role
                permissions.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                2. Information Collected and Processed
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-[#111827]">Workspace &amp; Account Records:</strong>{' '}
                  Company name, company identifier code, optional facility location, operator full
                  name, work email address, optional phone number, and assigned role (Company
                  Admin, Supervisor, or Technician).
                </li>
                <li>
                  <strong className="text-[#111827]">Authentication &amp; Google OAuth Data:</strong>{' '}
                  When a Company Admin chooses Continue with Google, WAPOL receives and verifies a
                  signed Google OpenID identity token containing the verified email address and
                  subject identifier strictly to authenticate the workspace administrator account.
                </li>
                <li>
                  <strong className="text-[#111827]">Maintenance &amp; Fault Telemetry:</strong>{' '}
                  Equipment asset metadata, plain-language fault descriptions, structured triage
                  classifications, attached fault evidence images (up to three per report), work
                  notes, closure summaries, and supervisor audit trail timestamps.
                </li>
                <li>
                  <strong className="text-[#111827]">Session &amp; Security Controls:</strong>{' '}
                  Scoped authentication cookies and browser session tokens used exclusively to
                  maintain active sessions, enforce CSRF protections, and prevent unauthorized
                  cross-portal access.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                3. How Information Is Used
              </h2>
              <p>
                Operational fault descriptions are parsed to draft suggested equipment components,
                observed symptoms, maintenance categories, and priority ratings for human supervisor
                confirmation. WAPOL does not sell customer maintenance records or use private tenant
                fault logs for third-party advertising.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                4. Tenant Isolation, Security, and Retention
              </h2>
              <p>
                Each plant organization operates inside a strict tenant boundary. Uploaded fault
                evidence files are validated, stripped of unnecessary metadata, and served only to
                authorized members of the owning organization. Work orders, activity logs, and audit
                exports remain accessible according to your organization&apos;s internal compliance
                retention requirements.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#111827]">
                5. Administrator Rights and Contact
              </h2>
              <p>
                Company Admins may provision, update, or deactivate Supervisor and Technician
                accounts and update workspace details from Staff Management and Profile Settings.
                For privacy inquiries or workspace data requests, contact your designated Company
                Admin or plant IT compliance lead.
              </p>
            </section>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
