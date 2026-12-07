import * as React from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { IS_ADMIN_APP, isRoleAllowedInCurrentApp } from '@/config/appTarget';
import { useAuth } from '@/store/authStore';
import { normalizeApiError } from '@/api/client';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  GoogleOAuthButton,
  launchGoogleOAuthRedirect,
} from '@/components/auth/GoogleOAuthButton';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage({ active = true }: { active?: boolean }) {
  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [showPassword, setShowPassword] = React.useState(false);
  const [googleRedirecting, setGoogleRedirecting] = React.useState(false);
  const [serverError, setServerError] = React.useState<{
    title?: string;
    message: string;
    hint?: string;
  } | null>(null);
  const emailInputRef = React.useRef<HTMLInputElement | null>(null);

  const prefilledEmail = searchParams.get('email') || '';
  const fromLocation = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: prefilledEmail, password: '' },
  });

  React.useEffect(() => {
    if (!active) return;
    document.title = 'Log in | WAPOL';
    const timer = window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [active]);

  if (active && isAuthenticated && isRoleAllowedInCurrentApp(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    if (!active) return;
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
      const errObj = {
        title: normalized.title || 'Sign-In Failed',
        message: normalized.message,
        hint: normalized.hint,
      };
      setServerError(errObj);
      toast.error(errObj.title, { description: errObj.message });
      if (normalized.fieldErrors?.email) {
        setError('email', { message: normalized.fieldErrors.email });
      }
      if (normalized.fieldErrors?.password) {
        setError('password', { message: normalized.fieldErrors.password });
      }
    }
  };

  const emailField = register('email');

  return (
    <div className="wapol-login-card">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <span className="wapol-login-eyebrow">WAPOL // CONSOLE ACCESS</span>
          <h2 className="wapol-login-title">Sign in</h2>
        </div>
        <img
          src="/wapol-logo.svg"
          alt="WAPOL"
          width={45}
          height={32}
          decoding="async"
          className="mt-0.5 h-8 w-auto shrink-0 select-none"
        />
      </div>

      {serverError && (
        <ErrorAlert
          title={serverError.title}
          message={serverError.message}
          hint={serverError.hint}
          className="mb-4"
        />
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="wapol-login-field">
          <label htmlFor="wapol-login-email" className="wapol-login-label">
            Email address
          </label>
          <div className="wapol-login-input-wrap">
            <input
              id="wapol-login-email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              className="wapol-login-input"
              aria-invalid={Boolean(errors.email)}
              {...emailField}
              ref={(el) => {
                emailField.ref(el);
                emailInputRef.current = el;
              }}
            />
          </div>
          {errors.email?.message && (
            <p role="alert" className="wapol-login-field-error">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="wapol-login-field">
          <label htmlFor="wapol-login-password" className="wapol-login-label">
            Password
          </label>
          <div className="wapol-login-input-wrap">
            <input
              id="wapol-login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter password"
              className="wapol-login-input wapol-login-input--with-toggle"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="wapol-login-toggle"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password?.message && (
            <p role="alert" className="wapol-login-field-error">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={isSubmitting || googleRedirecting || !active}
            className="wapol-login-submit"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </form>

      {IS_ADMIN_APP && (
        <div className="mt-4 space-y-3">
          <div className="relative flex items-center justify-center">
            <span className="h-px w-full bg-[#111613]/12" aria-hidden="true" />
            <span className="bg-[#F8F8F6]/90 px-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[#525A55]">
              OR
            </span>
            <span className="h-px w-full bg-[#111613]/12" aria-hidden="true" />
          </div>

          <GoogleOAuthButton
            variant="login"
            label="Continue with Google"
            disabled={!active || isSubmitting}
            isLoading={googleRedirecting}
              onClick={() => {
                if (!active) return;
                setServerError(null);
                const launched = launchGoogleOAuthRedirect({
                  mode: 'login',
                  onError: (msg) => {
                    setServerError({
                      title: 'Google Sign-In Unavailable',
                      message: msg,
                    });
                    toast.error('Google Sign-In Unavailable', { description: msg });
                  },
                });
                if (launched) {
                  setGoogleRedirecting(true);
                }
              }}
            />
          </div>
        )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#111613]/10 pt-3.5 text-[11px] text-[#525A55]">
        <span>Authorized plant portal</span>
        <div className="flex items-center gap-3">
          <Link to="/privacy" className="hover:text-[#111613] hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-[#111613] hover:underline">
            Terms
          </Link>
        </div>
      </div>
    </div>
  );
}
