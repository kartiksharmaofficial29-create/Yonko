import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { logClientError } from '@/lib/errorLogger';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { BrandWordmark } from '@/components/landing/LandingNavbar';
import { WapolAuthBackdrop } from '@/components/auth/WapolAuthBackdrop';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  GOOGLE_OAUTH_TX_KEY,
  GOOGLE_PENDING_PROFILE_KEY,
  type GoogleOAuthTransaction,
} from '@/components/auth/GoogleOAuthButton';

interface OAuthCallbackErrorState {
  title: string;
  message: string;
  hint?: string;
}

const GOOGLE_OAUTH_TX_MAX_AGE_MS = 15 * 60 * 1000;

export function GoogleCallbackPage() {
  useDocumentTitle('Verifying Google Sign-In');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { establishOAuthSession } = useAuth();

  const [errorState, setErrorState] = React.useState<OAuthCallbackErrorState | null>(null);
  const [failedMode, setFailedMode] = React.useState<'login' | 'signup'>('login');
  const hasProcessedRef = React.useRef(false);

  React.useEffect(() => {
    if (hasProcessedRef.current) return;
    hasProcessedRef.current = true;

    const oauthError = searchParams.get('error');
    const code = searchParams.get('code');
    const returnedState = searchParams.get('state');

    let tx: GoogleOAuthTransaction | null = null;
    try {
      const raw = sessionStorage.getItem(GOOGLE_OAUTH_TX_KEY);
      if (raw) {
        tx = JSON.parse(raw) as GoogleOAuthTransaction;
      }
      sessionStorage.removeItem(GOOGLE_OAUTH_TX_KEY);
    } catch {
      tx = null;
    }

    if (tx?.mode === 'login' || tx?.mode === 'signup') {
      setFailedMode(tx.mode);
    }

    if (oauthError) {
      logClientError({
        category: 'oauth',
        code: 'ERR_OAUTH_CANCELLED',
        severity: 'warning',
        summary: 'Google sign-in flow cancelled by user.',
      });
      const errObj = {
        title: 'Sign-In Cancelled',
        message: 'Google sign-in was cancelled before account verification completed.',
        hint: 'Return to sign in with your work email or restart Continue with Google.',
      };
      setErrorState(errObj);
      toast.error(errObj.title, { description: errObj.message });
      return;
    }

    const isFreshTx =
      Boolean(tx) &&
      typeof tx?.startedAt === 'number' &&
      Date.now() - tx.startedAt <= GOOGLE_OAUTH_TX_MAX_AGE_MS;

    if (!code || !returnedState || !tx || !isFreshTx || tx.state !== returnedState) {
      logClientError({
        category: 'oauth',
        code: 'ERR_OAUTH_STATE',
        severity: 'warning',
        summary: 'Google OAuth transaction expired or state mismatch.',
      });
      const errObj = {
        title: 'Verification Session Expired',
        message: 'This Google verification link expired or does not match your current browser session.',
        hint: 'Return to the previous screen and click Continue with Google to start a fresh attempt.',
      };
      setErrorState(errObj);
      toast.error(errObj.title, { description: errObj.message });
      return;
    }

    const redirectUri = `${window.location.origin}/auth/google/callback`;

    const runVerification = async () => {
      try {
        const res = await authService.googleLogin({
          code,
          redirect_uri: redirectUri,
          mode: tx!.mode,
          onboarding_token: tx!.onboardingToken,
        });

        if (res.requires_name_completion && res.google_signup_token && res.email) {
          try {
            sessionStorage.setItem(
              GOOGLE_PENDING_PROFILE_KEY,
              JSON.stringify({
                google_signup_token: res.google_signup_token,
                email: res.email,
                organization: res.organization ?? null,
              })
            );
          } catch {
            // Router state still carries it cleanly
          }
          navigate('/onboarding/complete-profile', {
            replace: true,
            state: {
              google_signup_token: res.google_signup_token,
              email: res.email,
              organization: res.organization ?? null,
            },
          });
          return;
        }

        if (res.access && res.user) {
          const verifiedUser = establishOAuthSession(res.access, res.refresh, res.user);
          try {
            sessionStorage.removeItem('rr_admin_onboarding_draft');
            sessionStorage.removeItem(GOOGLE_PENDING_PROFILE_KEY);
          } catch {
            // ignore
          }
          toast.success(`Welcome back, ${verifiedUser.full_name}`);
          navigate('/dashboard', { replace: true });
          return;
        }

        logClientError({
          category: 'oauth',
          code: 'ERR_OAUTH_INCOMPLETE',
          severity: 'error',
          summary: 'Google authentication response missing session payload.',
        });
        const errObj = {
          title: 'Verification Incomplete',
          message: 'Google sign-in could not be completed at this time.',
          hint: 'Return and try again, or sign in with your email and password.',
        };
        setErrorState(errObj);
        toast.error(errObj.title, { description: errObj.message });
      } catch (err) {
        const normalized = normalizeApiError(err);
        const errObj = {
          title: normalized.title || 'Google Verification Failed',
          message: normalized.message,
          hint: normalized.hint || 'Return to the previous page and start Google Sign-In again.',
        };
        setErrorState(errObj);
        toast.error(errObj.title, { description: errObj.message });
      }
    };

    runVerification();
  }, [establishOAuthSession, navigate, searchParams]);

  return (
    <WapolAuthBackdrop maxWidthClass="max-w-[460px]">
      <div className="bg-white rounded-2xl border border-[#EAEAEA] shadow-[0_20px_50px_-16px_rgba(0,0,0,0.08)] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#F3F3F5] pb-5">
          <BrandWordmark size="md" />
        </div>

        {errorState ? (
          <div className="space-y-5">
            <div>
              <h1 className="text-[19px] font-bold tracking-tight text-[#1A1A1A]">
                Google Sign-In Could Not Complete
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#737373]">
                Review the issue below before returning to your workspace sign-in.
              </p>
            </div>

            <ErrorAlert
              title={errorState.title}
              message={errorState.message}
              hint={errorState.hint}
            />

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-end">
              <Link
                to="/onboarding"
                className="inline-flex h-10 items-center justify-center rounded-md border border-[#E5E7EB] bg-white px-4 text-xs font-medium text-[#1A1A1A] transition hover:bg-[#FAFAFB]"
              >
                Register Company
              </Link>
              <Link
                to={failedMode === 'signup' ? '/onboarding' : '/login'}
                className="inline-flex h-10 items-center justify-center rounded-md bg-[#212121] px-5 text-xs font-semibold text-white transition hover:bg-[#111111]"
              >
                {failedMode === 'signup' ? 'Return to Onboarding' : 'Return to Admin Sign In'}
              </Link>
            </div>
          </div>
        ) : (
          <div className="py-2 space-y-4">
            <h1 className="text-[19px] font-bold tracking-tight text-[#1A1A1A]">
              Verifying Google Account
            </h1>
            <div className="flex items-center gap-3 rounded-lg border border-[#EAEAEA] bg-[#FAFAFB] px-4 py-3.5">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#212121]" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-[#525252]">
                Checking workspace access and signing you in...
              </p>
            </div>
          </div>
        )}
      </div>
    </WapolAuthBackdrop>
  );
}
