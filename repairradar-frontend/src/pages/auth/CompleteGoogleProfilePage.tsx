import * as React from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { authService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { BrandWordmark } from '@/components/landing/LandingNavbar';
import { WapolAuthBackdrop } from '@/components/auth/WapolAuthBackdrop';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { GOOGLE_PENDING_PROFILE_KEY } from '@/components/auth/GoogleOAuthButton';
import type { Organization } from '@/types';

interface PendingProfilePayload {
  google_signup_token: string;
  email: string;
  organization: Organization | null;
}

function loadPendingProfile(stateData: unknown): PendingProfilePayload | null {
  if (stateData && typeof stateData === 'object') {
    const candidate = stateData as Partial<PendingProfilePayload>;
    if (candidate.google_signup_token && candidate.email) {
      return {
        google_signup_token: candidate.google_signup_token,
        email: candidate.email,
        organization: candidate.organization ?? null,
      };
    }
  }
  try {
    const raw = sessionStorage.getItem(GOOGLE_PENDING_PROFILE_KEY);
    return raw ? (JSON.parse(raw) as PendingProfilePayload) : null;
  } catch {
    return null;
  }
}

export function CompleteGoogleProfilePage() {
  useDocumentTitle('Complete Admin Profile | WAPOL');
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, establishOAuthSession } = useAuth();

  const [pending] = React.useState<PendingProfilePayload | null>(() =>
    loadPendingProfile(location.state)
  );
  const [serverError, setServerError] = React.useState<{
    title?: string;
    message: string;
    hint?: string;
  } | null>(null);

  const schema = React.useMemo(
    () =>
      z.object({
        full_name: z
          .string()
          .trim()
          .min(2, 'Enter your full name (at least 2 characters).')
          .max(120, 'Name must be 120 characters or fewer.')
          .refine((val) => /[a-zA-Z0-9]/.test(val), {
            message: 'Enter a valid display name.',
          })
          .refine(
            (val) =>
              !val.includes('@') &&
              !val.includes('<') &&
              !val.includes('>') &&
              val.toLowerCase() !== (pending?.email || '').toLowerCase(),
            {
              message: 'Enter your display name rather than an email address.',
            }
          ),
        phone_number: z.string().trim().max(32, 'Phone number is too long.').optional(),
      }),
    [pending?.email]
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: '',
      phone_number: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!pending) {
    return <Navigate to="/onboarding" replace />;
  }

  const clearPendingProfile = () => {
    try {
      sessionStorage.removeItem(GOOGLE_PENDING_PROFILE_KEY);
    } catch {
      // ignore storage cleanup errors
    }
  };

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const res = await authService.completeGoogleProfile({
        google_signup_token: pending.google_signup_token,
        full_name: values.full_name,
        phone_number: values.phone_number,
      });
      const verifiedUser = establishOAuthSession(res.access, res.refresh, res.user);
      clearPendingProfile();
      try {
        sessionStorage.removeItem('rr_admin_onboarding_draft');
      } catch {
        // ignore storage cleanup errors
      }
      toast.success(`Welcome, ${verifiedUser.full_name}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError({
        title: normalized.title,
        message: normalized.message,
        hint: normalized.hint,
      });
      toast.error(normalized.title || 'Could not complete profile', {
        description: normalized.message,
      });
      if (normalized.fieldErrors?.full_name) {
        setError('full_name', { message: normalized.fieldErrors.full_name });
      }
    }
  };

  return (
    <WapolAuthBackdrop>
      <div className="bg-white rounded-2xl border border-[#EAEAEA] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.08)] flex flex-col md:flex-row md:min-h-[580px] overflow-hidden">
        {/* Left Sidebar: clean neutral #FAF9F9 matching AdminOnboardingPage */}
        <aside className="w-full md:w-[260px] shrink-0 bg-[#FAF9F9] p-5 sm:p-7 md:p-8 border-b md:border-b-0 md:border-r border-[#E5E7EB] flex flex-col justify-between">
          <div>
            <div className="mb-5 md:mb-10">
              <Link
                to="/"
                aria-label="WAPOL Home"
                className="inline-flex items-center select-none transition-opacity hover:opacity-85"
              >
                <BrandWordmark size="md" />
              </Link>
            </div>

            <h4 className="text-gray-900 font-semibold text-lg sm:text-xl leading-snug tracking-tight mb-4 md:mb-9">
              Setup your
              <br className="hidden md:inline" />
              {' '}Plant Workspace
            </h4>

            <ul className="grid grid-cols-3 md:grid-cols-1 gap-1.5 md:space-y-1.5 md:gap-0">
              <li>
                <div className="w-full px-3 py-3 rounded-lg text-sm font-medium flex items-center justify-between text-gray-500">
                  <span className="flex items-center space-x-3">
                    <span className="text-xs font-semibold w-4">1</span>
                    <span>Register Company</span>
                  </span>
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
                </div>
              </li>

              <li>
                <div className="w-full px-3 py-3 rounded-lg text-sm font-medium flex items-center justify-between text-gray-500">
                  <span className="flex items-center space-x-3">
                    <span className="text-xs font-semibold w-4">2</span>
                    <span>Admin Signup</span>
                  </span>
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
                </div>
              </li>

              <li>
                <div className="w-full px-3 py-3 rounded-lg text-sm font-medium flex items-center space-x-3 bg-[#E5E7EB] text-gray-900">
                  <span className="text-xs font-semibold w-4">3</span>
                  <span>Enter Your Name</span>
                </div>
              </li>
            </ul>
          </div>
        </aside>

        {/* Right Form Area */}
        <div className="flex-1 p-5 sm:p-7 md:p-10 flex flex-col justify-between bg-white">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex-1 flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Enter Your Name</h1>
                  <p className="mt-1 text-xs text-gray-500">
                    This name appears in your Admin console header, profile button, and activity logs.
                  </p>
                </div>

                {pending.organization?.name && (
                  <div className="bg-[#FAF9F9] border border-gray-200 border-l-2 border-l-[#212121] rounded-r px-3 py-1.5 text-left shrink-0">
                    <span className="block text-[9px] font-medium text-gray-500 uppercase leading-none tracking-wider">
                      Company Tenant Registered
                    </span>
                    <span className="block text-xs font-semibold text-gray-900 leading-tight mt-0.5">
                      {pending.organization.name}
                    </span>
                    {pending.organization.company_code && (
                      <span className="block text-[10px] font-semibold text-gray-600 leading-tight mt-0.5 tabular-nums">
                        Company ID: {pending.organization.company_code}
                      </span>
                    )}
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

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-gray-600">
                    Verified Google Email
                  </label>
                  <div className="flex items-center justify-between rounded-md border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-700">
                    <span className="truncate">{pending.email}</span>
                    <span className="ml-2 shrink-0 text-[11px] font-medium text-gray-500">
                      Google
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="google-complete-full-name"
                    className="block text-[13px] font-medium text-gray-600"
                  >
                    Admin Full Name *
                  </label>
                  <input
                    id="google-complete-full-name"
                    type="text"
                    autoFocus
                    autoComplete="name"
                    placeholder="e.g. Kartik Sharma"
                    aria-invalid={Boolean(errors.full_name)}
                    className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#212121] transition rounded-md px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400"
                    {...register('full_name')}
                  />
                  {errors.full_name?.message && (
                    <p role="alert" className="text-[11px] text-[#C9252B]">
                      {errors.full_name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="google-complete-phone"
                    className="block text-[13px] font-medium text-gray-600"
                  >
                    Phone Number (Optional)
                  </label>
                  <input
                    id="google-complete-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+1-555-0100"
                    className="w-full bg-white border border-gray-300 focus:outline-none focus:border-[#212121] transition rounded-md px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400"
                    {...register('phone_number')}
                  />
                  {errors.phone_number?.message && (
                    <p role="alert" className="text-[11px] text-[#C9252B]">
                      {errors.phone_number.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col pt-5 border-t border-gray-100 mt-4">
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                <Link
                  to="/onboarding"
                  onClick={clearPendingProfile}
                  className="inline-flex min-h-[40px] items-center justify-center sm:justify-start text-[13px] font-medium text-gray-500 px-3 py-2 hover:bg-gray-100 rounded transition"
                >
                  &lt; Back to Onboarding
                </Link>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-[#212121] hover:bg-[#111111] disabled:opacity-60 text-white text-[13px] font-semibold min-h-[42px] px-5 py-2.5 rounded-md shadow-sm transition cursor-pointer"
                >
                  {isSubmitting ? 'Saving Profile...' : 'Continue to Admin Dashboard >'}
                </button>
              </div>
              <div className="text-center md:text-right mt-4">
                <span className="text-xs text-gray-500">
                  Already completed setup?{' '}
                  <Link
                    to="/login"
                    onClick={clearPendingProfile}
                    className="font-bold text-gray-800 hover:underline"
                  >
                    Admin Sign In
                  </Link>
                </span>
              </div>
            </div>
          </form>
        </div>
      </div>
    </WapolAuthBackdrop>
  );
}
