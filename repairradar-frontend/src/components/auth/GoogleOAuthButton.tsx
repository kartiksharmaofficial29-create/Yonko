import { cn } from '@/lib/utils';

export const GOOGLE_OAUTH_TX_KEY = 'wapol_google_oauth_tx';
export const GOOGLE_PENDING_PROFILE_KEY = 'wapol_google_pending_profile';

export interface GoogleOAuthTransaction {
  state: string;
  mode: 'login' | 'signup';
  onboardingToken?: string;
  companyName?: string;
  startedAt: number;
}

function generateOAuthState(): string | null {
  if (typeof window === 'undefined' || !window.crypto?.getRandomValues) {
    return null;
  }
  const bytes = new Uint8Array(24);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function launchGoogleOAuthRedirect({
  mode,
  onboardingToken,
  companyName,
  onError,
}: {
  mode: 'login' | 'signup';
  onboardingToken?: string;
  companyName?: string;
  onError?: (message: string) => void;
}): boolean {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
  if (!clientId || clientId.includes('your-google-client-id')) {
    onError?.(
      'Google OAuth Client ID is not configured yet. Set VITE_GOOGLE_CLIENT_ID in your frontend .env file.'
    );
    return false;
  }

  if (mode === 'signup' && !onboardingToken) {
    onError?.('Complete company registration before signing up with Google.');
    return false;
  }

  const state = generateOAuthState();
  if (!state) {
    onError?.('Secure random generator is unavailable in this browser.');
    return false;
  }
  const redirectUri = `${window.location.origin}/auth/google/callback`;
  const tx: GoogleOAuthTransaction = {
    state,
    mode,
    onboardingToken,
    companyName,
    startedAt: Date.now(),
  };
  try {
    sessionStorage.setItem(GOOGLE_OAUTH_TX_KEY, JSON.stringify(tx));
  } catch {
    onError?.('Browser session storage is unavailable. Allow session storage and try again.');
    return false;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    access_type: 'online',
  });

  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  return true;
}

function GoogleMarkSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function GoogleOAuthButton({
  label = 'Continue with Google',
  disabled = false,
  isLoading = false,
  variant = 'card',
  onClick,
  className,
}: {
  label?: string;
  disabled?: boolean;
  isLoading?: boolean;
  variant?: 'card' | 'login';
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      onClick={onClick}
      className={cn(
        'inline-flex w-full items-center justify-center gap-2.5 border border-[#111613]/18 bg-white px-4 font-semibold text-[#111613] shadow-[0_1px_2px_rgba(17,22,19,0.04)] transition-all duration-150',
        'hover:border-[#111613]/40 hover:bg-[#FAF9F9] active:bg-[#EBE7DD]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111613]/25',
        'disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer',
        variant === 'login' ? 'h-[44px] rounded-[2px] text-[13px]' : 'h-[42px] rounded-md text-[13px]',
        className
      )}
    >
      <GoogleMarkSvg />
      <span>{isLoading ? 'Connecting to Google...' : label}</span>
    </button>
  );
}
