import * as React from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, AlertCircle, Info, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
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

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
const HAS_GOOGLE_CLIENT_ID = Boolean(
  GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== 'your-google-client-id'
);

export function LoginPage() {
  useDocumentTitle('Log In');
  const { isAuthenticated, login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = React.useState(false);
  const googleButtonRef = React.useRef<HTMLDivElement | null>(null);

  const fromLocation = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const redirectForRole = React.useCallback(() => {
    if (fromLocation && fromLocation !== '/login' && fromLocation !== '/register') {
      navigate(fromLocation, { replace: true });
      return;
    }
    navigate('/dashboard', { replace: true });
  }, [fromLocation, navigate]);

  React.useEffect(() => {
    if (!HAS_GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_ID) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response.credential) return;
          setServerError(null);
          setGoogleBusy(true);
          try {
            const signedInUser = await loginWithGoogle(response.credential);
            toast.success(`Signed in as ${signedInUser.full_name}`);
            redirectForRole();
          } catch (err) {
            setServerError(normalizeApiError(err).message);
          } finally {
            setGoogleBusy(false);
          }
        },
      });
      googleButtonRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        width: 380,
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [loginWithGoogle, redirectForRole]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const signedInUser = await login(values);
      toast.success(`Welcome back, ${signedInUser.full_name}`);
      redirectForRole();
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
      eyebrow="OPERATIONS CONSOLE"
      title="Sign in to RepairRadar."
      subtitle="Authenticate with your factory credentials to review fault reports, triage work orders, or update assigned maintenance tasks."
    >
      <div className="rounded-[8px] border border-[#D8D4C8] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 border-b border-[#EBE7DD] pb-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl font-bold text-[#0C0D0B]">Console Sign In</h2>
            <span className="flex items-center gap-1 font-mono text-[11px] text-[#545851]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#FFB000]" />
              SECURE RBAC
            </span>
          </div>
          <p className="mt-1 text-xs text-[#545851]">
            Access is automatically scoped to your plant role (Supervisor, Technician, or Admin).
          </p>
        </div>

        {/* Demo Quick-Fill Hints */}
        <div className="mb-5 rounded-[6px] border border-[#D8D4C8] bg-[#F5F3EC] p-3 text-xs text-[#545851]">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0C0D0B]">
            <Info className="h-3.5 w-3.5 text-[#FFB000]" />
            Plant Demo Credentials
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => fillDemoAccount('supervisor@example.com', 'Admin123!')}
              className="rounded border border-[#D8D4C8] bg-white px-2 py-1 text-left text-[11px] hover:border-[#FFB000] hover:bg-[#FFFDF9]"
            >
              <span className="block font-medium text-[#0C0D0B]">Supervisor</span>
              <span className="block text-[10px] text-[#8A8F86]">Full Triage Access</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemoAccount('alex@repairradar.com', 'Tech123!')}
              className="rounded border border-[#D8D4C8] bg-white px-2 py-1 text-left text-[11px] hover:border-[#FFB000] hover:bg-[#FFFDF9]"
            >
              <span className="block font-medium text-[#0C0D0B]">Technician</span>
              <span className="block text-[10px] text-[#8A8F86]">Assigned Only</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemoAccount('admin@repairradar.com', 'Admin123!')}
              className="rounded border border-[#D8D4C8] bg-white px-2 py-1 text-left text-[11px] hover:border-[#FFB000] hover:bg-[#FFFDF9]"
            >
              <span className="block font-medium text-[#0C0D0B]">Admin</span>
              <span className="block text-[10px] text-[#8A8F86]">Plant Provisioning</span>
            </button>
          </div>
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
            placeholder="supervisor@example.com"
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
            isLoading={isSubmitting || googleBusy}
            loadingText="Authenticating..."
          >
            Log in to Console
          </AppButton>
        </form>

        {HAS_GOOGLE_CLIENT_ID && (
          <div className="mt-5 space-y-3 border-t border-[#EBE7DD] pt-5">
            <p className="text-center font-mono text-[10px] uppercase tracking-wider text-[#8A8F86]">
              Or continue with SSO
            </p>
            <div ref={googleButtonRef} className="flex justify-center" />
          </div>
        )}

        <div className="mt-6 border-t border-[#EBE7DD] pt-4 text-center text-xs text-[#545851]">
          New factory supervisor?{' '}
          <Link to="/register" className="font-semibold text-[#0C0D0B] hover:underline">
            Register supervisor account
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
