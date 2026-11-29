import * as React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Check, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/store/authStore';
import { normalizeApiError } from '@/api/client';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { AppInput } from '@/components/ui/AppInput';
import { AppButton } from '@/components/ui/AppButton';
import { Checkbox } from '@/components/ui/Checkbox';
import { cn } from '@/lib/utils';

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Enter your full name (at least 2 characters).'),
    email: z.string().trim().email('Enter a valid work email address.'),
    organization_name: z
      .string()
      .trim()
      .min(2, 'Enter your factory or plant name.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirm_password: z.string().min(1, 'Confirm your password.'),
    terms_accepted: z.boolean().refine((val) => val === true, {
      message: 'You must accept the operational terms to register.',
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  useDocumentTitle('Supervisor Registration');
  const { isAuthenticated, register: registerAccount } = useAuth();
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: '',
      email: '',
      organization_name: '',
      password: '',
      confirm_password: '',
      terms_accepted: false,
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const passwordValue = watch('password') || '';
  const termsAccepted = watch('terms_accepted');

  const passwordRules = [
    { label: '8+ characters', met: passwordValue.length >= 8 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(passwordValue) },
    { label: 'Lowercase letter', met: /[a-z]/.test(passwordValue) },
    { label: 'Number', met: /[0-9]/.test(passwordValue) },
  ];

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const result = await registerAccount(values);
      if (result.requiresLogin) {
        toast.success(
          result.message || 'Supervisor account created. Sign in to access your plant console.'
        );
        navigate('/login', { replace: true });
      } else {
        toast.success('Supervisor workspace initialized.');
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
      if (normalized.fieldErrors) {
        Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
          if (field in values) {
            setError(field as keyof RegisterFormValues, { message });
          }
        });
      }
    }
  };

  return (
    <AuthLayout
      eyebrow="SUPERVISOR REGISTRATION"
      title="Create plant supervisor account."
      subtitle="Public registration provisions a Supervisor account for your organization. Technicians and additional administrators are provisioned internally by an authorized Admin."
    >
      <div className="rounded-[8px] border border-[#D8D4C8] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 border-b border-[#EBE7DD] pb-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-bold text-[#0C0D0B]">Create Account</h2>
            <span className="rounded border border-[#CC8D00] bg-[#FFF8EB] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#996A00]">
              SUPERVISOR ONLY
            </span>
          </div>
          <p className="mt-1 text-xs text-[#545851]">
            Technician accounts cannot self-register and are created by your Plant Admin.
          </p>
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
            label="Full Name"
            autoComplete="name"
            placeholder="e.g. Jordan Vance"
            required
            error={errors.full_name?.message}
            {...register('full_name')}
          />

          <AppInput
            label="Work Email"
            type="email"
            autoComplete="email"
            placeholder="jordan.vance@plant.example"
            required
            error={errors.email?.message}
            {...register('email')}
          />

          <AppInput
            label="Plant / Organization Name"
            autoComplete="organization"
            placeholder="e.g. Precision Stamping Line 4"
            required
            error={errors.organization_name?.message}
            {...register('organization_name')}
          />

          <AppInput
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Create password"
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

          <div className="grid grid-cols-2 gap-2 rounded-[4px] border border-[#D8D4C8] bg-[#F5F3EC] p-2.5">
            {passwordRules.map((rule) => (
              <div
                key={rule.label}
                className={cn(
                  'flex items-center gap-1.5 text-[11px]',
                  rule.met ? 'font-medium text-[#15803D]' : 'text-[#8A8F86]'
                )}
              >
                <Check
                  className={cn('h-3 w-3 shrink-0', rule.met ? 'opacity-100 text-[#15803D]' : 'opacity-30')}
                  aria-hidden="true"
                />
                <span>{rule.label}</span>
              </div>
            ))}
          </div>

          <AppInput
            label="Confirm Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Re-enter password"
            required
            error={errors.confirm_password?.message}
            {...register('confirm_password')}
          />

          <Checkbox
            id="terms-accepted"
            checked={termsAccepted}
            onCheckedChange={(checked) =>
              setValue('terms_accepted', checked, { shouldValidate: true })
            }
            error={errors.terms_accepted?.message}
            label={
              <span>
                I understand that NLP output is strictly suggested and requires supervisor confirmation, and I accept the{' '}
                <Link to="/terms" className="font-medium text-[#0C0D0B] underline">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="font-medium text-[#0C0D0B] underline">
                  Privacy Policy
                </Link>
                .
              </span>
            }
          />

          <AppButton
            type="submit"
            variant="primary"
            size="lg"
            className="w-full bg-[#FFB000] text-[#0C0D0B] font-semibold hover:bg-[#E59E00]"
            isLoading={isSubmitting}
            loadingText="Provisioning Supervisor Account..."
          >
            Create Supervisor Account
          </AppButton>
        </form>

        <div className="mt-6 border-t border-[#EBE7DD] pt-4 text-center text-xs text-[#545851]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#0C0D0B] hover:underline">
            Sign in to console
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
