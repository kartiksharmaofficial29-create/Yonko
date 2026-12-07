import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminOnboardingPage } from '@/pages/auth/AdminOnboardingPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { GoogleCallbackPage } from '@/pages/auth/GoogleCallbackPage';
import { CompleteGoogleProfilePage } from '@/pages/auth/CompleteGoogleProfilePage';
import {
  GOOGLE_OAUTH_TX_KEY,
  GOOGLE_PENDING_PROFILE_KEY,
} from '@/components/auth/GoogleOAuthButton';

const hoisted = vi.hoisted(() => ({
  isAdminApp: true,
  registerCompanyMock: vi.fn(),
  googleLoginMock: vi.fn(),
  completeGoogleProfileMock: vi.fn(),
  establishOAuthSessionMock: vi.fn(),
}));

const registerCompanyMock = hoisted.registerCompanyMock;
const googleLoginMock = hoisted.googleLoginMock;
const completeGoogleProfileMock = hoisted.completeGoogleProfileMock;
const establishOAuthSessionMock = hoisted.establishOAuthSessionMock;

vi.mock('@/config/appTarget', () => ({
  get IS_ADMIN_APP() {
    return hoisted.isAdminApp;
  },
  isRoleAllowedInCurrentApp: (role?: string | null) => role === 'admin',
}));

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    isInitializing: false,
    login: vi.fn(),
    loginWithGoogle: vi.fn(),
    establishOAuthSession: (...args: any[]) => hoisted.establishOAuthSessionMock(...args),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    hasRole: () => false,
  }),
}));

vi.mock('@/api/services', () => ({
  authService: {
    registerCompany: (...args: any[]) => hoisted.registerCompanyMock(...args),
    resumeOnboarding: vi.fn(),
    adminSignup: vi.fn(),
    googleLogin: (...args: any[]) => hoisted.googleLoginMock(...args),
    completeGoogleProfile: (...args: any[]) => hoisted.completeGoogleProfileMock(...args),
  },
}));

describe('Admin Google OAuth Login, Onboarding & Profile Name Completion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    hoisted.isAdminApp = true;
    establishOAuthSessionMock.mockImplementation((_a, _r, u) => u);
  });

  it('hides Google OAuth in onboarding Step 1 and reveals it only after company registration in Step 2', async () => {
    registerCompanyMock.mockResolvedValueOnce({
      organization: {
        id: 11,
        name: 'Precision Forging Co',
        slug: 'precision-forging-co',
        company_code: 'CMP-1122-AB',
      },
      company_id: 'CMP-1122-AB',
      onboarding_token: 'onb-token-123',
    });

    render(
      <MemoryRouter initialEntries={['/onboarding']}>
        <Routes>
          <Route path="/onboarding" element={<AdminOnboardingPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Register Company' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign up with Google/i })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Company \/ Plant Name/i), {
      target: { value: 'Precision Forging Co' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Admin Signup/i }));

    expect(await screen.findByRole('heading', { name: 'Admin Signup' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign up with Google/i })).toBeInTheDocument();
  });

  it('shows Continue with Google on Admin Login and hides it on Field App Login', () => {
    hoisted.isAdminApp = true;
    const { rerender } = render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage active />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();

    hoisted.isAdminApp = false;
    rerender(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage active />
      </MemoryRouter>
    );
    expect(screen.queryByRole('button', { name: /Continue with Google/i })).not.toBeInTheDocument();
  });

  it('routes Google signup callback to the Enter Name page instead of using email as profile name', async () => {
    sessionStorage.setItem(
      GOOGLE_OAUTH_TX_KEY,
      JSON.stringify({
        state: 'csrf-state-xyz',
        mode: 'signup',
        onboardingToken: 'onb-token-123',
        companyName: 'Precision Forging Co',
        startedAt: Date.now(),
      })
    );
    googleLoginMock.mockResolvedValueOnce({
      requires_name_completion: true,
      google_signup_token: 'gsignup-tok-999',
      email: 'kartik@gmail.com',
      organization: {
        id: 11,
        name: 'Precision Forging Co',
        slug: 'precision-forging-co',
        company_code: 'CMP-1122-AB',
      },
    });

    render(
      <MemoryRouter initialEntries={['/auth/google/callback?code=g-code-1&state=csrf-state-xyz']}>
        <Routes>
          <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
          <Route path="/onboarding/complete-profile" element={<CompleteGoogleProfilePage />} />
          <Route path="/dashboard" element={<div>Admin Dashboard Target</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Enter Your Name' })).toBeInTheDocument();
    expect(screen.getAllByText('kartik@gmail.com').length).toBeGreaterThanOrEqual(1);

    // Entering an email address as name is blocked client-side
    const nameInput = screen.getByLabelText(/Admin Full Name/i);
    fireEvent.change(nameInput, { target: { value: 'kartik@gmail.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Admin Dashboard/i }));
    expect(
      await screen.findByText(/Enter your display name rather than an email address/i)
    ).toBeInTheDocument();
    expect(completeGoogleProfileMock).not.toHaveBeenCalled();

    // Entering real name completes Admin profile & establishes session
    completeGoogleProfileMock.mockResolvedValueOnce({
      access: 'jwt-access',
      refresh: 'jwt-refresh',
      user: {
        id: 55,
        email: 'kartik@gmail.com',
        full_name: 'Kartik Sharma',
        role: 'admin',
        organization_name: 'Precision Forging Co',
      },
    });

    fireEvent.change(nameInput, { target: { value: 'Kartik Sharma' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Admin Dashboard/i }));

    await waitFor(() => {
      expect(completeGoogleProfileMock).toHaveBeenCalledWith({
        google_signup_token: 'gsignup-tok-999',
        full_name: 'Kartik Sharma',
        phone_number: '',
      });
      expect(establishOAuthSessionMock).toHaveBeenCalledWith(
        'jwt-access',
        'jwt-refresh',
        expect.objectContaining({ full_name: 'Kartik Sharma', email: 'kartik@gmail.com' })
      );
      expect(sessionStorage.getItem(GOOGLE_PENDING_PROFILE_KEY)).toBeNull();
    });

    expect(await screen.findByText('Admin Dashboard Target')).toBeInTheDocument();
  });

  it('rejects expired OAuth CSRF transactions without calling the backend', async () => {
    sessionStorage.setItem(
      GOOGLE_OAUTH_TX_KEY,
      JSON.stringify({
        state: 'stale-state-123',
        mode: 'login',
        startedAt: Date.now() - 20 * 60 * 1000,
      })
    );

    render(
      <MemoryRouter initialEntries={['/auth/google/callback?code=g-code-2&state=stale-state-123']}>
        <Routes>
          <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Google Sign-In Could Not Complete')).toBeInTheDocument();
    expect(screen.getByText('Verification Session Expired')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ERR_OAUTH_STATE|Ref:\s*WPL-/);
    expect(googleLoginMock).not.toHaveBeenCalled();
  });

  it('normalizes raw Google verification and clock-skew errors into clean actionable UX alerts', async () => {
    sessionStorage.setItem(
      GOOGLE_OAUTH_TX_KEY,
      JSON.stringify({
        state: 'valid-state-123',
        mode: 'login',
        startedAt: Date.now(),
      })
    );

    const fakeAxiosError = {
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          success: false,
          message: 'Failed to verify authorization code with Google. Please try again.',
        },
      },
    };
    googleLoginMock.mockRejectedValueOnce(fakeAxiosError);

    render(
      <MemoryRouter initialEntries={['/auth/google/callback?code=g-code-3&state=valid-state-123']}>
        <Routes>
          <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Verification Session Invalid')).toBeInTheDocument();
    expect(
      screen.getByText('Your Google sign-in attempt expired or could not be confirmed.')
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ERR_|Ref:\s*WPL-/);
    expect(screen.queryByText(/authorization code/i)).not.toBeInTheDocument();
  });
});
