import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { animate, stagger } from 'animejs';
import { AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { IS_ADMIN_APP } from '@/config/appTarget';
import { useAuth } from '@/store/authStore';
import { normalizeApiError } from '@/api/client';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { prefersReducedMotion } from '@/lib/utils';
import { HeroTransformationStage } from './HeroTransformationStage';

const fieldLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid work email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type FieldLoginValues = z.infer<typeof fieldLoginSchema>;

function FieldLandingLoginCard() {
  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FieldLoginValues>({
    resolver: zodResolver(fieldLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated && user) {
    return (
      <div className="rounded-[10px] border border-[#D8D4C8] bg-white p-6 shadow-sm sm:p-7">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1C5D43]">
          ACTIVE FIELD SESSION · {user.organization_name}
        </p>
        <h2 className="mt-2 font-editorial text-2xl font-bold text-[#111613]">
          Signed in as {user.full_name}
        </h2>
        <p className="mt-1 text-sm text-[#646B66]">
          Role: <span className="font-semibold uppercase text-[#111613]">{user.role}</span>
        </p>
        <div className="mt-5">
          <AppButton asChild variant="primary" size="lg" className="w-full">
            <Link to="/dashboard">
              Open {user.role === 'technician' ? 'Technician' : 'Supervisor'} Dashboard
              <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
            </Link>
          </AppButton>
        </div>
      </div>
    );
  }

  const onSubmit = async (values: FieldLoginValues) => {
    setServerError(null);
    try {
      const signedInUser = await login(values);
      toast.success(`Welcome back, ${signedInUser.full_name}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <div className="rounded-[10px] border border-[#D8D4C8] bg-white p-6 shadow-sm sm:p-7">
      <div className="mb-4 flex items-center justify-between border-b border-[#EBE7DD] pb-3.5">
        <div>
          <h2 className="font-editorial text-xl font-bold text-[#0C0D0B]">Staff Sign In</h2>
          <p className="mt-0.5 text-xs text-[#545851]">
            Login-only portal for Supervisors and Technicians.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded border border-[#C5DDD1] bg-[#E9F3EE] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#1C5D43]">
          <ShieldCheck className="h-3 w-3" />
          LOGIN ONLY
        </span>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 rounded-[6px] border border-[#E5E7E2] bg-[#F8F8F6] p-2.5">
        <button
          type="button"
          onClick={() => {
            setValue('email', 'marcus.vance@repairradar.com', { shouldValidate: true });
            setValue('password', 'DemoPassword123!', { shouldValidate: true });
          }}
          className="rounded border border-[#D8D4C8] bg-white px-2.5 py-1.5 text-left text-[11px] hover:border-[#1C5D43]"
        >
          <span className="block font-semibold text-[#0C0D0B]">Demo Supervisor</span>
          <span className="block text-[10px] text-[#646B66]">Triage &amp; Assign</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setValue('email', 'david.miller@repairradar.com', { shouldValidate: true });
            setValue('password', 'DemoPassword123!', { shouldValidate: true });
          }}
          className="rounded border border-[#D8D4C8] bg-white px-2.5 py-1.5 text-left text-[11px] hover:border-[#1C5D43]"
        >
          <span className="block font-semibold text-[#0C0D0B]">Demo Technician</span>
          <span className="block text-[10px] text-[#646B66]">Assigned Queue</span>
        </button>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-[4px] border border-[#FF4D4D] border-l-[4px] bg-[#FFF5F5] p-3 text-xs text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4D4D]" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3.5">
        <AppInput
          label="Staff Email"
          type="email"
          autoComplete="email"
          placeholder="staff@company.com"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <AppInput
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter password"
          required
          error={errors.password?.message}
          rightAddon={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="p-1 text-[#8A8F86] hover:text-[#0C0D0B]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...register('password')}
        />

        <div className="flex items-center justify-between text-xs">
          <span className="text-[#646B66]">Issued by your Company Admin</span>
          <Link to="/forgot-password" className="font-medium text-[#111613] hover:underline">
            Forgot password?
          </Link>
        </div>

        <AppButton
          type="submit"
          variant="primary"
          size="lg"
          className="w-full bg-[#FFB000] text-[#0C0D0B] font-semibold hover:bg-[#E59E00]"
          isLoading={isSubmitting}
          loadingText="Signing in..."
        >
          Sign in to Field Workspace
        </AppButton>
      </form>
    </div>
  );
}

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
          <div className="space-y-6 lg:col-span-6">
            <p
              data-hero-reveal="true"
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C5D43]"
            >
              {IS_ADMIN_APP
                ? 'REPAIRRADAR ADMIN APP · COMPANY PORTAL'
                : 'REPAIRRADAR FIELD APP · STAFF OPERATIONS'}
            </p>

            <h1
              data-hero-reveal="true"
              className="font-editorial text-4xl font-bold leading-[1.03] tracking-[-0.03em] text-[#111613] sm:text-5xl"
            >
              {IS_ADMIN_APP
                ? 'COMPANY MAINTENANCE. UNDER ADMIN COMMAND.'
                : 'MAINTENANCE REQUESTS. MADE ACTIONABLE.'}
            </h1>

            <p
              data-hero-reveal="true"
              className="max-w-lg text-base leading-relaxed text-[#646B66]"
            >
              {IS_ADMIN_APP
                ? 'Register your company workspace, create your Company Admin account, provision Supervisors and Technicians, and monitor every work order in real time.'
                : 'Turn machine fault reports into structured maintenance work orders. Supervisors review NLP suggestions and dispatch tasks; Technicians resolve assigned repairs.'}
            </p>

            <div
              data-hero-reveal="true"
              className="flex flex-wrap items-center gap-3 pt-1"
            >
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
                <a
                  href="#platform"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#111613] transition-colors hover:text-[#1C5D43]"
                >
                  Explore field workflow
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* Right Stage: Admin App shows live workflow preview; Field App shows Login-Only interface */}
          <div data-hero-reveal="true" className="lg:col-span-6">
            {IS_ADMIN_APP ? <HeroTransformationStage /> : <FieldLandingLoginCard />}
          </div>
        </div>
      </div>
    </section>
  );
}
