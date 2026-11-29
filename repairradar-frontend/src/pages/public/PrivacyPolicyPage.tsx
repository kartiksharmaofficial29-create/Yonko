import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingFooter } from '@/components/landing/LandingFooter';

export function PrivacyPolicyPage() {
  useDocumentTitle('Privacy Policy');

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
              LEGAL DOCUMENTATION
            </p>
            <h1 className="mt-2 font-editorial text-3xl font-bold tracking-tight text-[#111613] sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-2 font-mono text-xs text-[#646B66]">
              Effective date: November 27, 2026
            </p>
          </div>

          <div className="space-y-6 rounded-[8px] border border-[#E5E7E2] bg-white p-6 sm:p-8 text-sm leading-relaxed text-[#383F3A]">
            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                1. Scope &amp; Purpose
              </h2>
              <p>
                RepairRadar processes industrial maintenance and user account information solely to
                operate fault intake, NLP-assisted triage drafting, technician assignment, and
                work-order record keeping for your authorized factory organization.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                2. Information Processed
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Account &amp; Role Data:</strong> Full name, work email address,
                  organization name, optional profile photo, and assigned role (Supervisor,
                  Technician, or Administrator).
                </li>
                <li>
                  <strong>Operational Fault Records:</strong> Plain-language fault descriptions,
                  selected machine identifiers, attached evidence images (up to three per report),
                  work notes, and resolution summaries.
                </li>
                <li>
                  <strong>Session Tokens:</strong> Authentication tokens stored in browser session
                  storage and/or secure backend-issued cookies strictly for maintaining authenticated
                  access and refresh sessions.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                3. How Data Is Used
              </h2>
              <p>
                Fault descriptions are analyzed to draft suggested component, symptom, category, and
                priority fields for supervisor verification. Operational records remain isolated to
                your organization and are accessible only according to server-enforced role
                permissions.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                4. Data Retention &amp; Access Controls
              </h2>
              <p>
                Maintenance tickets, activity timelines, and resolution logs are retained according
                to your plant administrator&apos;s retention policy for equipment auditability.
                Administrators can manage technician and user access directly inside the platform.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-editorial text-lg font-semibold text-[#111613]">
                5. Contact
              </h2>
              <p>
                For questions regarding data handling or access removal within your organization,
                contact your plant administrator or reach out through your configured organization
                support channel.
              </p>
            </section>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
