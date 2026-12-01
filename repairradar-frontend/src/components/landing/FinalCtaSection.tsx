import { Link } from 'react-router-dom';
import { IS_ADMIN_APP } from '@/config/appTarget';
import { AppButton } from '@/components/ui/AppButton';

export function FinalCtaSection() {
  return (
    <section id="contact" className="border-t border-[#E5E7E2] bg-[#F8F8F6] py-20 sm:py-28">
      <div className="container text-center">
        <h2 className="mx-auto max-w-2xl font-editorial text-3xl font-bold tracking-tight text-[#111613] sm:text-4xl">
          Make the next maintenance decision clearer.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#646B66]">
          {IS_ADMIN_APP
            ? 'Register your company workspace, onboard your Admin account, and provision your plant team.'
            : 'Sign in with credentials issued by your Company Admin to triage reports or resolve assigned work orders.'}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {IS_ADMIN_APP ? (
            <>
              <AppButton asChild variant="primary" size="lg">
                <Link to="/onboarding">Register Your Company</Link>
              </AppButton>
              <AppButton asChild variant="outline" size="lg">
                <Link to="/login">Admin Sign In</Link>
              </AppButton>
            </>
          ) : (
            <AppButton asChild variant="primary" size="lg">
              <Link to="/login">Staff Sign In</Link>
            </AppButton>
          )}
        </div>
      </div>
    </section>
  );
}
