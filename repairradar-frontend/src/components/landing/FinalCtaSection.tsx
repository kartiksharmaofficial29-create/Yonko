import { Link } from 'react-router-dom';
import { AppButton } from '@/components/ui/AppButton';

export function FinalCtaSection() {
  return (
    <section id="contact" className="border-t border-[#E5E7E2] bg-[#F8F8F6] py-20 sm:py-28">
      <div className="container text-center">
        <h2 className="mx-auto max-w-2xl font-editorial text-3xl font-bold tracking-tight text-[#111613] sm:text-4xl">
          Make the next maintenance decision clearer.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#646B66]">
          Bring structure to every fault report, keep supervisors in command, and close repairs
          with a complete operational record.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <AppButton asChild variant="primary" size="lg">
            <Link to="/register">Request access</Link>
          </AppButton>
          <AppButton asChild variant="outline" size="lg">
            <Link to="/login">Log in</Link>
          </AppButton>
        </div>
      </div>
    </section>
  );
}
