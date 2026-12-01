import * as React from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Building2, Eye, EyeOff, Info, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { IS_ADMIN_APP, isRoleAllowedInCurrentApp } from '@/config/appTarget';
import { useAuth } from '@/store/authStore';
import { normalizeApiError } from '@/api/client';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { AppInput } from '@/components/ui/AppInput';
import { AppButton } from '@/components/ui/AppButton';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid work email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  useDocumentTitle(IS_ADMIN_APP ? 'Admin Sign In' : 'Staff Sign In');
  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const prefilledEmail = searchParams.get('email') || '';
  const onboardedCompany = searchParams.get('company') || '';
  const fromLocation = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: prefilledEmail, password: '' },
  });

  if (isAuthenticated && isRoleAllowedInCurrentApp(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const signedInUser = await login(values);
      toast.success(`Welcome back, ${signedInUser.full_name}`);
      if (
        fromLocation &&
        fromLocation !== '/login' &&
        fromLocation !== '/register' &&
        fromLocation !== '/onboarding'
      ) {
        navigate(fromLocation, { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
      if (normalized.fieldErrors?.email) {
        setError('email', { message: normalized.fieldErrors.email });
      }
      if (normalized.fieldErrors?.password) {
        setError('password', { message: normalized.fieldErrors.password });
      }
    }
  };

  const fillDemoAccount = (email: string, pass: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', pass, { shouldValidate: true });
  };

  return (
    <AuthLayout
      eyebrow={IS_ADMIN_APP ? 'ADMIN PORTAL · COMPANY OWNER' : 'FIELD APP · LOGIN ONLY'}
      title={IS_ADMIN_APP ? 'Sign in to Admin Portal.' : 'Sign in to Field Operations.'}
      subtitle={
        IS_ADMIN_APP
          ? 'Manage your company workspace, provision Supervisors and Technicians, and oversee plant maintenance operations.'
          : 'Access for Supervisors and Technicians using credentials issued by your Company Admin.'
      }
    >
      <div className="rounded-[8px] border border-[#D8D4C8] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 border-b border-[#EBE7DD] pb-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl font-bold text-[#0C0D0B]">
              {IS_ADMIN_APP ? 'Company Admin Sign In' : 'Staff Sign In'}
            </h2>
            <span className="flex items-center gap-1 font-mono text-[11px] text-[#545851]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#FFB000]" />
              {IS_ADMIN_APP ? 'ADMIN ONLY' : 'STAFF ONLY'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#545851]">
            {IS_ADMIN_APP
              ? 'Only Company Admin credentials are valid on this portal.'
              : 'Only Supervisor and Technician credentials are valid on this app.'}
          </p>
        </div>

        {IS_ADMIN_APP && onboardedCompany && (
          <div className="mb-5 flex items-start gap-2.5 rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE] p-3 text-xs text-[#1C5D43]">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <span className="block font-semibold text-[#0C0D0B]">
                {onboardedCompany} is ready.
              </span>
              <span>Sign in with your new Admin credentials to open your dashboard.</span>
            </div>
          </div>
        )}

        {/* Role-strict Demo Quick-Fill Hints */}
        <div className="mb-5 rounded-[6px] border border-[#D8D4C8] bg-[#F5F3EC] p-3 text-xs text-[#545851]">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0C0D0B]">
            <Info className="h-3.5 w-3.5 text-[#FFB000]" />
            {IS_ADMIN_APP ? 'Demo Company Admin Credential' : 'Demo Field Staff Credentials'}
          </div>
          {IS_ADMIN_APP ? (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('admin@repairradar.com', 'DemoPassword123!')}
                className="w-full rounded border border-[#D8D4C8] bg-white px-2.5 py-1.5 text-left text-[11px] hover:border-[#FFB000] hover:bg-[#FFFDF9]"
              >
                <span className="block font-medium text-[#0C0D0B]">Company Admin (Demo Manufacturing Plant)</span>
                <span className="block font-mono text-[10px] text-[#8A8F86]">
                  admin@repairradar.com
                </span>
              </button>
            </div>
          ) : (
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('marcus.vance@repairradar.com', 'DemoPassword123!')}
                className="rounded border border-[#D8D4C8] bg-white px-2 py-1.5 text-left text-[11px] hover:border-[#FFB000] hover:bg-[#FFFDF9]"
              >
                <span className="block font-medium text-[#0C0D0B]">Supervisor</span>
                <span className="block text-[10px] text-[#8A8F86]">Triage &amp; Dispatch</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemoAccount('david.miller@repairradar.com', 'DemoPassword123!')}
                className="rounded border border-[#D8D4C8] bg-white px-2 py-1.5 text-left text-[11px] hover:border-[#FFB000] hover:bg-[#FFFDF9]"
              >
                <span className="block font-medium text-[#0C0D0B]">Technician</span>
                <span className="block text-[10px] text-[#8A8F86]">Assigned Queue</span>
              </button>
            </div>
          )}
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-[4px] border border-[#FF4D4D] border-l-[4px] bg-[#FFF5F5] p-3 text-xs text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4D4D]" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <AppInput
            label="Work Email"
            type="email"
            autoComplete="email"
            placeholder={IS_ADMIN_APP ? 'admin@company.com' : 'staff@company.com'}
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

          <div className="flex items-center justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#545851] hover:text-[#0C0D0B] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <AppButton
            type="submit"
            variant="primary"
            size="lg"
            className="w-full bg-[#FFB000] text-[#0C0D0B] font-semibold hover:bg-[#E59E00]"
            isLoading={isSubmitting}
            loadingText="Authenticating..."
          >
            {IS_ADMIN_APP ? 'Sign in to Admin Portal' : 'Sign in to Field App'}
          </AppButton>
        </form>

        {IS_ADMIN_APP ? (
          <div className="mt-6 border-t border-[#EBE7DD] pt-4 text-center text-xs text-[#545851]">
            Setting up a new company?{' '}
            <Link to="/onboarding" className="font-semibold text-[#0C0D0B] hover:underline">
              Register company &amp; Admin account
            </Link>
          </div>
        ) : (
          <div className="mt-6 border-t border-[#EBE7DD] pt-4 text-center text-xs text-[#545851]">
            Staff accounts are provisioned exclusively by your Company Admin.
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
