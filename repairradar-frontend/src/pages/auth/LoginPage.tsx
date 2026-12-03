import * as React from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { isRoleAllowedInCurrentApp } from '@/config/appTarget';
import { useAuth } from '@/store/authStore';
import { normalizeApiError } from '@/api/client';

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
  const [serverError, setServerError] = React.useState<string | null>(null);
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
      setServerError(normalized.message);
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
      <div className="mb-6">
        <span className="wapol-login-eyebrow">WAPOL // CONSOLE ACCESS</span>
        <h2 className="wapol-login-title">Sign in</h2>
      </div>

      {serverError && (
        <div role="alert" className="wapol-login-error mb-4">
          {serverError}
        </div>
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
            disabled={isSubmitting || !active}
            className="wapol-login-submit"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </form>
    </div>
  );
}
