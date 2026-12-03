import * as React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowRight, Building2, Check, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { AppInput } from '@/components/ui/AppInput';
import { AppButton } from '@/components/ui/AppButton';
import { cn } from '@/lib/utils';
import type { Organization } from '@/types';

const companyStepSchema = z.object({
  name: z.string().trim().min(2, 'Enter your company name (at least 2 characters).'),
  industry: z.string().trim().optional(),
  location: z.string().trim().optional(),
  contact_email: z.string().trim().email('Enter a valid contact email.').optional().or(z.literal('')),
});

const adminStepSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Enter your full name (at least 2 characters).'),
    email: z.string().trim().email('Enter a valid work email address.'),
    phone_number: z.string().trim().optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    password_confirm: z.string().min(1, 'Confirm your password.'),
  })
  .refine((data) => data.password === data.password_confirm, {
    message: 'Passwords do not match.',
    path: ['password_confirm'],
  });

type CompanyStepValues = z.infer<typeof companyStepSchema>;
type AdminStepValues = z.infer<typeof adminStepSchema>;

export function AdminOnboardingPage() {
  useDocumentTitle('Register Company & Admin Account');
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = React.useState<1 | 2>(1);
  const [registeredCompany, setRegisteredCompany] = React.useState<Organization | null>(null);
  const [onboardingToken, setOnboardingToken] = React.useState<string>('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const companyForm = useForm<CompanyStepValues>({
    resolver: zodResolver(companyStepSchema),
    defaultValues: { name: '', industry: '', location: '', contact_email: '' },
  });

  const adminForm = useForm<AdminStepValues>({
    resolver: zodResolver(adminStepSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone_number: '',
      password: '',
      password_confirm: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const passwordValue = adminForm.watch('password') || '';
  const passwordRules = [
    { label: '8+ characters', met: passwordValue.length >= 8 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(passwordValue) },
    { label: 'Lowercase letter', met: /[a-z]/.test(passwordValue) },
    { label: 'Number', met: /[0-9]/.test(passwordValue) },
  ];

  const handleCompanySubmit = async (values: CompanyStepValues) => {
    setServerError(null);
    try {
      const res = await authService.registerCompany(values);
      setRegisteredCompany(res.organization);
      setOnboardingToken(res.onboarding_token);
      setStep(2);
      toast.success(`Company "${res.organization.name}" registered. Now create your Admin account.`);
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
      if (normalized.fieldErrors) {
        Object.entries(normalized.fieldErrors).forEach(([field, msg]) => {
          if (field in values) {
            companyForm.setError(field as keyof CompanyStepValues, { message: msg });
          }
        });
      }
    }
  };

  const handleAdminSubmit = async (values: AdminStepValues) => {
    setServerError(null);
    if (!onboardingToken || !registeredCompany) {
      setStep(1);
      setServerError('Company registration session missing. Please complete Step 1 first.');
      return;
    }

    try {
      const res = await authService.adminSignup({
        onboarding_token: onboardingToken,
        full_name: values.full_name,
        email: values.email,
        phone_number: values.phone_number,
        password: values.password,
        password_confirm: values.password_confirm,
      });
      toast.success(
        res.message ||
          `Admin account created for ${registeredCompany.name}. Sign in to open your Admin Dashboard.`
      );
      navigate(
        `/login?email=${encodeURIComponent(values.email)}&company=${encodeURIComponent(
          registeredCompany.name
        )}`,
        { replace: true }
      );
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
      if (normalized.fieldErrors?.onboarding_token) {
        setOnboardingToken('');
        setStep(1);
        return;
      }
      if (normalized.fieldErrors) {
        Object.entries(normalized.fieldErrors).forEach(([field, msg]) => {
          if (field in values) {
            adminForm.setError(field as keyof AdminStepValues, { message: msg });
          }
        });
      }
    }
  };

  return (
    <AuthLayout
      eyebrow="ADMIN PORTAL · COMPANY ONBOARDING"
      title={step === 1 ? 'Step 1: Register your company.' : 'Step 2: Create Company Admin.'}
      subtitle={
        step === 1
          ? 'Create an isolated company workspace first. All equipment, staff accounts, fault reports, and work orders are scoped strictly to your company.'
          : `Link your Company Admin owner account to ${registeredCompany?.name ?? 'your company'}. After signup, sign in to provision Supervisors and Technicians.`
      }
    >
      <div className="rounded-[8px] border border-[#D8D4C8] bg-white p-6 shadow-sm sm:p-8">
        {/* Step Progress Indicator */}
        <div className="mb-5 grid grid-cols-2 gap-2 border-b border-[#EBE7DD] pb-4">
          <div
            className={cn(
              'flex items-center gap-2 rounded-[6px] border px-3 py-2 text-xs',
              step === 1
                ? 'border-[#1C5D43] bg-[#E9F3EE] font-semibold text-[#1C5D43]'
                : 'border-[#C5DDD1] bg-[#F5F9F7] text-[#15803D]'
            )}
          >
            {step > 1 ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <Building2 className="h-4 w-4 shrink-0" />
            )}
            <span>1. Register Company</span>
          </div>
          <div
            className={cn(
              'flex items-center gap-2 rounded-[6px] border px-3 py-2 text-xs',
              step === 2
                ? 'border-[#1C5D43] bg-[#E9F3EE] font-semibold text-[#1C5D43]'
                : 'border-[#E5E7E2] bg-[#F8F8F6] text-[#646B66]'
            )}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>2. Admin Signup</span>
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

        {step === 1 ? (
          <form
            onSubmit={companyForm.handleSubmit(handleCompanySubmit)}
            noValidate
            className="space-y-4"
          >
            <AppInput
              label="Company / Plant Name"
              autoComplete="organization"
              placeholder="e.g. Apex Precision Manufacturing"
              required
              error={companyForm.formState.errors.name?.message}
              {...companyForm.register('name')}
            />

            <AppInput
              label="Industry (Optional)"
              placeholder="e.g. Automotive Stamping, Food Packaging"
              error={companyForm.formState.errors.industry?.message}
              {...companyForm.register('industry')}
            />

            <AppInput
              label="Plant Location (Optional)"
              placeholder="e.g. Detroit, MI — Facility B"
              error={companyForm.formState.errors.location?.message}
              {...companyForm.register('location')}
            />

            <AppInput
              label="Operations Contact Email (Optional)"
              type="email"
              placeholder="operations@company.com"
              error={companyForm.formState.errors.contact_email?.message}
              {...companyForm.register('contact_email')}
            />

            <AppButton
              type="submit"
              variant="primary"
              size="lg"
              className="w-full bg-[#FFB000] text-[#0C0D0B] font-semibold hover:bg-[#E59E00]"
              isLoading={companyForm.formState.isSubmitting}
              loadingText="Registering Company..."
            >
              Continue to Admin Signup
              <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
            </AppButton>
          </form>
        ) : (
          <form
            onSubmit={adminForm.handleSubmit(handleAdminSubmit)}
            noValidate
            className="space-y-4"
          >
            {registeredCompany && (
              <div className="rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE] p-3 text-xs text-[#1C5D43]">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-wider">
                  COMPANY TENANT REGISTERED
                </span>
                <span className="mt-0.5 block font-editorial text-sm font-bold text-[#0C0D0B]">
                  {registeredCompany.name}
                </span>
              </div>
            )}

            <AppInput
              label="Admin Full Name"
              autoComplete="name"
              placeholder="e.g. Jordan Vance"
              required
              error={adminForm.formState.errors.full_name?.message}
              {...adminForm.register('full_name')}
            />

            <AppInput
              label="Admin Work Email"
              type="email"
              autoComplete="email"
              placeholder="admin@company.com"
              required
              error={adminForm.formState.errors.email?.message}
              {...adminForm.register('email')}
            />

            <AppInput
              label="Phone Number (Optional)"
              placeholder="+1-555-0100"
              error={adminForm.formState.errors.phone_number?.message}
              {...adminForm.register('phone_number')}
            />

            <AppInput
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create strong password"
              required
              error={adminForm.formState.errors.password?.message}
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
              {...adminForm.register('password')}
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
              error={adminForm.formState.errors.password_confirm?.message}
              {...adminForm.register('password_confirm')}
            />

            <AppButton
              type="submit"
              variant="primary"
              size="lg"
              className="w-full bg-[#FFB000] text-[#0C0D0B] font-semibold hover:bg-[#E59E00]"
              isLoading={adminForm.formState.isSubmitting}
              loadingText="Creating Admin Account..."
            >
              Complete Admin Signup
            </AppButton>
          </form>
        )}

        <div className="mt-6 border-t border-[#EBE7DD] pt-4 text-center text-xs text-[#545851]">
          Already registered your company?{' '}
          <Link to="/login" className="font-semibold text-[#0C0D0B] hover:underline">
            Admin Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
