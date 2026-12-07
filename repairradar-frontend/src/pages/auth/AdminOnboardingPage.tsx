import * as React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { BrandWordmark } from '@/components/landing/LandingNavbar';
import {
  GoogleOAuthButton,
  launchGoogleOAuthRedirect,
} from '@/components/auth/GoogleOAuthButton';
import { WapolAuthBackdrop } from '@/components/auth/WapolAuthBackdrop';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { cn } from '@/lib/utils';
import type { Organization } from '@/types';

const ONBOARDING_DRAFT_KEY = 'rr_admin_onboarding_draft';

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
    password: z.string(),
    password_confirm: z.string().min(1, 'Confirm your password.'),
  })
  .superRefine((data, ctx) => {
    const missing: string[] = [];
    if (data.password.length < 8) missing.push('at least 8 characters');
    if (!/[A-Z]/.test(data.password)) missing.push('an uppercase letter');
    if (!/[a-z]/.test(data.password)) missing.push('a lowercase letter');
    if (!/[0-9]/.test(data.password)) missing.push('a number');

    if (missing.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Password must include ${missing.join(', ')}.`,
        path: ['password'],
      });
    }

    if (data.password !== data.password_confirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Passwords do not match.',
        path: ['password_confirm'],
      });
    }
  });

type CompanyStepValues = z.infer<typeof companyStepSchema>;
type AdminStepValues = z.infer<typeof adminStepSchema>;

const resumeStepSchema = z.object({
  name: z.string().trim().min(2, 'Enter your registered company name (at least 2 characters).'),
  company_id: z.string().trim().min(1, 'Enter the Company ID assigned during registration.'),
});
type ResumeStepValues = z.infer<typeof resumeStepSchema>;

interface OnboardingDraft {
  step: 1 | 2;
  company: CompanyStepValues;
  registeredCompany: Organization | null;
  onboardingToken: string;
  adminProfile: {
    full_name: string;
    email: string;
    phone_number: string;
  };
}

function loadDraft(): OnboardingDraft | null {
  try {
    const raw = sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as OnboardingDraft) : null;
  } catch {
    return null;
  }
}

export function AdminOnboardingPage() {
  useDocumentTitle('Register Company & Admin Account');
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const initialDraft = React.useMemo(() => loadDraft(), []);

  const [step, setStep] = React.useState<1 | 2>(() =>
    initialDraft?.step === 2 && initialDraft.onboardingToken && initialDraft.registeredCompany ? 2 : 1
  );
  const [registeredCompany, setRegisteredCompany] = React.useState<Organization | null>(
    () => initialDraft?.registeredCompany ?? null
  );
  const [onboardingToken, setOnboardingToken] = React.useState<string>(
    () => initialDraft?.onboardingToken ?? ''
  );
  const [showPassword, setShowPassword] = React.useState(false);
  const [confirmPasteBlocked, setConfirmPasteBlocked] = React.useState(false);
  const [copiedTenantInfo, setCopiedTenantInfo] = React.useState(false);
  const [resumeMode, setResumeMode] = React.useState(false);
  const [googleRedirecting, setGoogleRedirecting] = React.useState(false);
  const [serverError, setServerError] = React.useState<{
    title?: string;
    message: string;
    hint?: string;
  } | null>(null);

  const companyForm = useForm<CompanyStepValues>({
    resolver: zodResolver(companyStepSchema),
    defaultValues: initialDraft?.company ?? {
      name: '',
      industry: '',
      location: '',
      contact_email: '',
    },
  });

  const resumeForm = useForm<ResumeStepValues>({
    resolver: zodResolver(resumeStepSchema),
    defaultValues: {
      name: initialDraft?.company?.name ?? '',
      company_id: '',
    },
  });

  const adminForm = useForm<AdminStepValues>({
    resolver: zodResolver(adminStepSchema),
    defaultValues: {
      full_name: initialDraft?.adminProfile?.full_name ?? '',
      email: initialDraft?.adminProfile?.email ?? '',
      phone_number: initialDraft?.adminProfile?.phone_number ?? '',
      password: '',
      password_confirm: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleAdminInvalid = (fieldErrors: Record<string, { message?: string }>) => {
    const firstMessage = Object.values(fieldErrors).find((item) => item?.message)?.message;
    if (firstMessage) {
      setServerError({
        title: 'Check Required Details',
        message: firstMessage,
      });
      toast.error('Check Required Details', { description: firstMessage });
    }
  };

  const handleCopyTenantInfo = async () => {
    if (!registeredCompany) return;
    const text = registeredCompany.company_code
      ? `Company Name: ${registeredCompany.name}\nCompany ID: ${registeredCompany.company_code}`
      : `Company Name: ${registeredCompany.name}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedTenantInfo(true);
      toast.success('Company name and ID copied.');
      window.setTimeout(() => setCopiedTenantInfo(false), 2000);
    } catch {
      toast.error('Could not copy company details.');
    }
  };

  const handleSaveAndClose = () => {
    try {
      const adminVals = adminForm.getValues();
      const draft: OnboardingDraft = {
        step,
        company: companyForm.getValues(),
        registeredCompany,
        onboardingToken,
        adminProfile: {
          full_name: adminVals.full_name,
          email: adminVals.email,
          phone_number: adminVals.phone_number ?? '',
        },
      };
      sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
      toast.success('Workspace onboarding draft saved.');
    } catch {
      // Ignore storage errors and return home cleanly
    }
    navigate('/');
  };

  const handleCompanySubmit = async (values: CompanyStepValues) => {
    setServerError(null);
    const matchesRegistered =
      registeredCompany &&
      onboardingToken &&
      registeredCompany.name.trim() === values.name.trim() &&
      (registeredCompany.industry || '') === (values.industry?.trim() || '') &&
      (registeredCompany.location || '') === (values.location?.trim() || '') &&
      (registeredCompany.contact_email || '') === (values.contact_email?.trim().toLowerCase() || '');

    if (matchesRegistered) {
      setStep(2);
      return;
    }

    try {
      const res = await authService.registerCompany(values);
      setRegisteredCompany(res.organization);
      setOnboardingToken(res.onboarding_token);
      setResumeMode(false);
      setStep(2);
      toast.success(`Company "${res.organization.name}" registered. Now create your Admin account.`);
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError({
        title: normalized.title,
        message: normalized.message,
        hint: normalized.hint,
      });
      toast.error(normalized.title || 'Registration failed', { description: normalized.message });
      if (normalized.fieldErrors) {
        Object.entries(normalized.fieldErrors).forEach(([field, msg]) => {
          if (field in values) {
            companyForm.setError(field as keyof CompanyStepValues, { message: msg });
          }
        });
      }
    }
  };

  const openResumeAdminSignup = () => {
    setServerError(null);
    const typedName = companyForm.getValues('name')?.trim();
    resumeForm.reset({
      name: typedName || '',
      company_id: '',
    });
    setResumeMode(true);
  };

  const handleResumeSubmit = async (values: ResumeStepValues) => {
    setServerError(null);
    try {
      const res = await authService.resumeOnboarding({
        name: values.name,
        company_id: values.company_id,
      });
      setRegisteredCompany(res.organization);
      setOnboardingToken(res.onboarding_token);
      setResumeMode(false);
      setStep(2);
      toast.success(res.message || `Resuming Admin signup for "${res.organization.name}".`);
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError({
        title: normalized.title,
        message: normalized.message,
        hint: normalized.hint,
      });
      toast.error(normalized.title || 'Could not resume onboarding', {
        description: normalized.message,
      });
      if (normalized.fieldErrors?.name) {
        resumeForm.setError('name', { message: normalized.fieldErrors.name });
      }
      if (normalized.fieldErrors?.company_id) {
        resumeForm.setError('company_id', { message: normalized.fieldErrors.company_id });
      }
    }
  };

  const handleAdminSubmit = async (values: AdminStepValues) => {
    setServerError(null);
    if (!onboardingToken || !registeredCompany) {
      setStep(1);
      setServerError({
        title: 'Registration Session Missing',
        message: 'Company registration session missing. Please complete Step 1 first.',
      });
      toast.error('Registration Session Missing', {
        description: 'Company registration session missing. Please complete Step 1 first.',
      });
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
      try {
        sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
      } catch {
        // Ignore storage errors
      }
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
      setServerError({
        title: normalized.title,
        message: normalized.message,
        hint: normalized.hint,
      });
      toast.error(normalized.title || 'Admin signup failed', { description: normalized.message });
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
    <WapolAuthBackdrop
      topTag="WAPOL // PLANT WORKSPACE ONBOARDING"
      rightMeta={`STEP 0${step} OF 02`}
    >
      <div className="bg-white rounded-2xl border border-[#111613]/[0.09] shadow-[0_28px_70px_-18px_rgba(17,22,19,0.16),0_4px_20px_rgba(17,22,19,0.05)] flex flex-col md:flex-row md:min-h-[660px] overflow-hidden">
        {/* Sidebar Nav */}
        <aside className="w-full md:w-[260px] shrink-0 bg-[#FAF9F9] p-5 sm:p-7 md:p-8 border-b md:border-b-0 md:border-r border-[#E5E7EB] flex flex-col justify-between">
          <div>
            {/* Official WAPOL Brand Wordmark */}
            <div className="mb-5 md:mb-10">
              <Link
                to="/"
                aria-label="WAPOL Home"
                className="inline-flex items-center select-none transition-opacity hover:opacity-85"
              >
                <BrandWordmark size="md" />
              </Link>
            </div>

            {/* Nav Title */}
            <h4 className="text-[#111613] font-semibold text-lg sm:text-xl leading-snug tracking-tight mb-4 md:mb-9">
              Setup your
              <br className="hidden md:inline" />
              {' '}Plant Workspace
            </h4>

            {/* Two-Step Navigation List */}
            <ul className="grid grid-cols-2 md:grid-cols-1 gap-2 md:space-y-1.5 md:gap-0">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setServerError(null);
                    setResumeMode(false);
                    setStep(1);
                  }}
                  className={cn(
                    'w-full px-3 py-3 rounded-lg text-sm font-medium flex items-center justify-between text-left transition',
                    step === 1 && !resumeMode
                      ? 'bg-[#E5E7EB] text-gray-900 cursor-default'
                      : 'text-gray-400 hover:bg-gray-100 cursor-pointer'
                  )}
                >
                  <span className="flex items-center space-x-3">
                    <span className="text-xs font-semibold w-4">1</span>
                    <span>Register Company</span>
                  </span>
                  {step === 2 && (
                    <svg
                      className="w-4 h-4 text-gray-500 shrink-0"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              </li>

              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (step === 2) return;
                    if (registeredCompany && onboardingToken) {
                      setServerError(null);
                      setResumeMode(false);
                      setStep(2);
                    } else {
                      openResumeAdminSignup();
                    }
                  }}
                  className={cn(
                    'w-full px-3 py-3 rounded-lg text-sm font-medium flex items-center space-x-3 text-left transition',
                    step === 2 || resumeMode
                      ? 'bg-[#E5E7EB] text-gray-900 cursor-default'
                      : 'text-gray-500 hover:bg-gray-100 cursor-pointer'
                  )}
                >
                  <span className="text-xs font-semibold w-4">2</span>
                  <span>Admin Signup</span>
                </button>
              </li>
            </ul>
          </div>
        </aside>

        {/* Form Content Area */}
        <div className="flex-1 p-5 sm:p-7 md:p-10 flex flex-col justify-between bg-white">
          {step === 1 && resumeMode ? (
            <form
              onSubmit={resumeForm.handleSubmit(handleResumeSubmit)}
              noValidate
              className="flex-1 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">Admin Signup</h3>
                  <p className="mt-1.5 text-xs text-gray-500">
                    Already registered your company without creating an Admin account? Enter your
                    registered company name and assigned Company ID to continue to Admin Signup.
                  </p>
                </div>

                {serverError && (
                  <ErrorAlert
                    title={serverError.title}
                    message={serverError.message}
                    hint={serverError.hint}
                  />
                )}

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onboarding-resume-company-name"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Registered Company Name *
                    </label>
                    <input
                      id="onboarding-resume-company-name"
                      type="text"
                      autoComplete="organization"
                      placeholder="e.g. Apex Precision Manufacturing"
                      aria-invalid={Boolean(resumeForm.formState.errors.name)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400"
                      {...resumeForm.register('name')}
                    />
                    {resumeForm.formState.errors.name?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {resumeForm.formState.errors.name.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="onboarding-resume-company-id"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Company ID *
                    </label>
                    <input
                      id="onboarding-resume-company-id"
                      type="text"
                      autoComplete="off"
                      placeholder=""
                      aria-invalid={Boolean(resumeForm.formState.errors.company_id)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2.5 text-sm font-mono text-gray-900"
                      {...resumeForm.register('company_id')}
                    />
                    {resumeForm.formState.errors.company_id?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {resumeForm.formState.errors.company_id.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col pt-6 border-t border-gray-100 mt-4">
                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleSaveAndClose}
                    className="flex items-center space-x-1.5 text-xs text-gray-400 font-medium hover:text-gray-600 cursor-pointer"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
                      />
                    </svg>
                    <span>Save and close</span>
                  </button>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setServerError(null);
                        setResumeMode(false);
                      }}
                      className="text-[13px] font-medium text-gray-500 px-4 py-2 hover:bg-gray-100 rounded transition flex items-center cursor-pointer"
                    >
                      &lt; Back
                    </button>
                    <button
                      type="submit"
                      disabled={resumeForm.formState.isSubmitting}
                      className="bg-[#27272A] hover:bg-[#111613] disabled:opacity-60 text-white text-[13px] font-semibold px-5 py-2.5 rounded-md shadow-sm transition cursor-pointer"
                    >
                      {resumeForm.formState.isSubmitting
                        ? 'Checking Company...'
                        : 'Continue to Admin Signup >'}
                    </button>
                  </div>
                </div>
                <div className="text-center md:text-right mt-4">
                  <span className="text-xs text-gray-500">
                    Already have an Admin account?{' '}
                    <Link to="/login" className="font-bold text-gray-800 hover:underline">
                      Admin Sign In
                    </Link>
                  </span>
                </div>
              </div>
            </form>
          ) : step === 1 ? (
            <form
              onSubmit={companyForm.handleSubmit(handleCompanySubmit)}
              noValidate
              className="flex-1 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">Register Company</h3>
                </div>

                {serverError && (
                  <ErrorAlert
                    title={serverError.title}
                    message={serverError.message}
                    hint={serverError.hint}
                  />
                )}

                <div className="space-y-4">
                  {/* Company Name */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onboarding-company-name"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Company / Plant Name *
                    </label>
                    <input
                      id="onboarding-company-name"
                      type="text"
                      autoComplete="organization"
                      placeholder="e.g. Apex Precision Manufacturing"
                      aria-invalid={Boolean(companyForm.formState.errors.name)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400"
                      {...companyForm.register('name')}
                    />
                    {companyForm.formState.errors.name?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {companyForm.formState.errors.name.message}
                      </p>
                    )}
                  </div>

                  {/* Industry */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onboarding-industry"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Industry (Optional)
                    </label>
                    <input
                      id="onboarding-industry"
                      type="text"
                      placeholder="e.g. Automotive Stamping, Food Packaging"
                      aria-invalid={Boolean(companyForm.formState.errors.industry)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400"
                      {...companyForm.register('industry')}
                    />
                    {companyForm.formState.errors.industry?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {companyForm.formState.errors.industry.message}
                      </p>
                    )}
                  </div>

                  {/* Location */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onboarding-location"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Plant Location (Optional)
                    </label>
                    <input
                      id="onboarding-location"
                      type="text"
                      placeholder="e.g. Detroit, MI (Facility B)"
                      aria-invalid={Boolean(companyForm.formState.errors.location)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400"
                      {...companyForm.register('location')}
                    />
                    {companyForm.formState.errors.location?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {companyForm.formState.errors.location.message}
                      </p>
                    )}
                  </div>

                  {/* Contact Email */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onboarding-contact-email"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Operations Contact Email (Optional)
                    </label>
                    <input
                      id="onboarding-contact-email"
                      type="email"
                      placeholder="operations@company.com"
                      aria-invalid={Boolean(companyForm.formState.errors.contact_email)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400"
                      {...companyForm.register('contact_email')}
                    />
                    {companyForm.formState.errors.contact_email?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {companyForm.formState.errors.contact_email.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Button Controls */}
              <div className="flex flex-col pt-6 border-t border-gray-100 mt-4">
                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleSaveAndClose}
                    className="flex items-center space-x-1.5 text-xs text-gray-400 font-medium hover:text-gray-600 cursor-pointer"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
                      />
                    </svg>
                    <span>Save and close</span>
                  </button>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      className="text-[13px] font-medium text-gray-300 px-3.5 py-2 flex items-center cursor-not-allowed"
                      disabled
                    >
                      &lt; Back
                    </button>
                    <button
                      type="submit"
                      disabled={companyForm.formState.isSubmitting}
                      className="bg-[#27272A] hover:bg-[#111613] disabled:opacity-60 text-white text-[13px] font-semibold px-5 py-2.5 rounded-md shadow-sm transition cursor-pointer"
                    >
                      {companyForm.formState.isSubmitting
                        ? 'Registering...'
                        : 'Continue to Admin Signup >'}
                    </button>
                  </div>
                </div>
                <div className="text-center md:text-right mt-5 space-y-3">
                  <span className="block text-xs text-gray-500">
                    Already registered your company?{' '}
                    <Link to="/login" className="font-bold text-gray-800 hover:underline">
                      Admin Sign In
                    </Link>
                  </span>
                  <p className="pt-1 text-[11px] leading-relaxed text-gray-400">
                    By registering, you agree to the WAPOL{' '}
                    <Link to="/terms" className="text-gray-600 hover:underline">
                      Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" className="text-gray-600 hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </form>
          ) : (
            <form
              onSubmit={adminForm.handleSubmit(handleAdminSubmit, handleAdminInvalid)}
              noValidate
              className="flex-1 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <h3 className="text-2xl font-bold text-gray-900">Admin Signup</h3>
                  {registeredCompany && (
                    <div className="bg-[#FAF9F9] border border-gray-200 border-l-2 border-l-[#27272A] rounded-r px-3 py-1.5 text-left flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[9px] font-medium text-gray-500 uppercase leading-none tracking-wider">
                          Company Tenant Registered
                        </span>
                        <span className="text-xs font-semibold text-gray-900 leading-tight">
                          {registeredCompany.name}
                        </span>
                        {registeredCompany.company_code && (
                          <span className="font-mono text-[10px] font-semibold text-gray-600 leading-tight">
                            Company ID: {registeredCompany.company_code}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyTenantInfo}
                        aria-label="Copy company name and ID"
                        title="Copy company name and ID"
                        className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded border border-gray-200 bg-white px-2 py-1 text-[10px] font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition cursor-pointer"
                      >
                        {copiedTenantInfo ? (
                          <>
                            <Check className="h-3 w-3 text-[#0F766E]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {serverError && (
                  <ErrorAlert
                    title={serverError.title}
                    message={serverError.message}
                    hint={serverError.hint}
                  />
                )}

                {registeredCompany && onboardingToken && (
                  <div className="space-y-3">
                    <GoogleOAuthButton
                      variant="card"
                      label="Sign up with Google"
                      disabled={adminForm.formState.isSubmitting}
                      isLoading={googleRedirecting}
                      onClick={() => {
                        setServerError(null);
                        try {
                          const draft: OnboardingDraft = {
                            step: 2,
                            company: companyForm.getValues(),
                            registeredCompany,
                            onboardingToken,
                            adminProfile: {
                              full_name: adminForm.getValues('full_name'),
                              email: adminForm.getValues('email'),
                              phone_number: adminForm.getValues('phone_number') ?? '',
                            },
                          };
                          sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
                        } catch {
                          // ignore draft save errors
                        }
                        const launched = launchGoogleOAuthRedirect({
                          mode: 'signup',
                          onboardingToken,
                          companyName: registeredCompany.name,
                          onError: (msg) => {
                            setServerError({
                              title: 'Google Sign-Up Unavailable',
                              message: msg,
                            });
                            toast.error('Google Sign-Up Unavailable', { description: msg });
                          },
                        });
                        if (launched) {
                          setGoogleRedirecting(true);
                        }
                      }}
                    />

                    <div className="relative flex items-center justify-center">
                      <span className="h-px w-full bg-gray-200" aria-hidden="true" />
                      <span className="whitespace-nowrap bg-white px-3 text-[11px] font-medium text-gray-400">
                        Or create with email
                      </span>
                      <span className="h-px w-full bg-gray-200" aria-hidden="true" />
                    </div>
                  </div>
                )}

                <div className="space-y-3.5">
                  {/* Full Name */}
                  <div className="space-y-1">
                    <label
                      htmlFor="onboarding-admin-name"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Admin Full Name *
                    </label>
                    <input
                      id="onboarding-admin-name"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Jordan Vance"
                      aria-invalid={Boolean(adminForm.formState.errors.full_name)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2 text-sm text-gray-900 placeholder-gray-400"
                      {...adminForm.register('full_name')}
                    />
                    {adminForm.formState.errors.full_name?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {adminForm.formState.errors.full_name.message}
                      </p>
                    )}
                  </div>

                  {/* Work Email */}
                  <div className="space-y-1">
                    <label
                      htmlFor="onboarding-admin-email"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Admin Work Email *
                    </label>
                    <input
                      id="onboarding-admin-email"
                      type="email"
                      autoComplete="email"
                      placeholder="admin@company.com"
                      aria-invalid={Boolean(adminForm.formState.errors.email)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2 text-sm text-gray-900 placeholder-gray-400"
                      {...adminForm.register('email')}
                    />
                    {adminForm.formState.errors.email?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {adminForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  {/* Phone (Optional) */}
                  <div className="space-y-1">
                    <label
                      htmlFor="onboarding-admin-phone"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Phone Number (Optional)
                    </label>
                    <input
                      id="onboarding-admin-phone"
                      type="tel"
                      placeholder="+1-555-0100"
                      aria-invalid={Boolean(adminForm.formState.errors.phone_number)}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2 text-sm text-gray-900 placeholder-gray-400"
                      {...adminForm.register('phone_number')}
                    />
                    {adminForm.formState.errors.phone_number?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {adminForm.formState.errors.phone_number.message}
                      </p>
                    )}
                  </div>

                  {/* Password */}
                  <div className="space-y-1">
                    <label
                      htmlFor="onboarding-admin-password"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Password *
                    </label>
                    <div className="relative">
                      <input
                        id="onboarding-admin-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Create strong password"
                        aria-invalid={Boolean(adminForm.formState.errors.password)}
                        onCopy={(e) => e.preventDefault()}
                        onCut={(e) => e.preventDefault()}
                        onDragStart={(e) => e.preventDefault()}
                        className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2 text-sm text-gray-900 placeholder-gray-400 pr-10"
                        {...adminForm.register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          {showPassword ? (
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                            />
                          ) : (
                            <>
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </>
                          )}
                        </svg>
                      </button>
                    </div>
                    {adminForm.formState.errors.password?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {adminForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div className="space-y-1">
                    <label
                      htmlFor="onboarding-admin-password-confirm"
                      className="block text-[13px] font-medium text-gray-600"
                    >
                      Confirm Password *
                    </label>
                    <input
                      id="onboarding-admin-password-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      aria-invalid={Boolean(adminForm.formState.errors.password_confirm)}
                      onPaste={(e) => {
                        e.preventDefault();
                        setConfirmPasteBlocked(true);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setConfirmPasteBlocked(true);
                      }}
                      className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#9CA3AF] transition rounded-md px-4 py-2 text-sm text-gray-900 placeholder-gray-400"
                      {...adminForm.register('password_confirm', {
                        onChange: () => {
                          if (confirmPasteBlocked) setConfirmPasteBlocked(false);
                        },
                      })}
                    />
                    {confirmPasteBlocked && (
                      <p role="status" className="text-[11px] text-[#9A6700]">
                        Pasting is disabled. Please type your confirmation password manually.
                      </p>
                    )}
                    {adminForm.formState.errors.password_confirm?.message && (
                      <p role="alert" className="text-[11px] text-[#C9252B]">
                        {adminForm.formState.errors.password_confirm.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Button Controls */}
              <div className="flex flex-col pt-5 border-t border-gray-100 mt-3">
                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleSaveAndClose}
                    className="flex items-center space-x-1.5 text-xs text-gray-400 font-medium hover:text-gray-600 cursor-pointer"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
                      />
                    </svg>
                    <span>Save and close</span>
                  </button>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setServerError(null);
                        setStep(1);
                      }}
                      className="text-[13px] font-medium text-gray-500 px-4 py-2 hover:bg-gray-100 rounded transition flex items-center cursor-pointer"
                    >
                      &lt; Back
                    </button>
                    <button
                      type="submit"
                      disabled={adminForm.formState.isSubmitting}
                      className="bg-[#27272A] hover:bg-[#111613] disabled:opacity-60 text-white text-[13px] font-semibold px-5 py-2.5 rounded-md shadow-sm transition cursor-pointer"
                    >
                      {adminForm.formState.isSubmitting
                        ? 'Creating Admin...'
                        : 'Complete Admin Signup >'}
                    </button>
                  </div>
                </div>
                <div className="text-center md:text-right mt-5 space-y-3">
                  <span className="block text-xs text-gray-500">
                    Already registered your company?{' '}
                    <Link to="/login" className="font-bold text-gray-800 hover:underline">
                      Admin Sign In
                    </Link>
                  </span>
                  <p className="pt-1 text-[11px] leading-relaxed text-gray-400">
                    By registering, you agree to the WAPOL{' '}
                    <Link to="/terms" className="text-gray-600 hover:underline">
                      Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" className="text-gray-600 hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </WapolAuthBackdrop>
  );
}
