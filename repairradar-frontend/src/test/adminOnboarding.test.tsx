import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError } from 'axios';
import { AdminOnboardingPage } from '@/pages/auth/AdminOnboardingPage';

const registerCompanyMock = vi.fn();
const resumeOnboardingMock = vi.fn();
const adminSignupMock = vi.fn();

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    isInitializing: false,
    login: vi.fn(),
    loginWithGoogle: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    hasRole: () => false,
  }),
}));

vi.mock('@/api/services', () => ({
  authService: {
    registerCompany: (...args: any[]) => registerCompanyMock(...args),
    resumeOnboarding: (...args: any[]) => resumeOnboardingMock(...args),
    adminSignup: (...args: any[]) => adminSignupMock(...args),
  },
}));

function renderOnboarding() {
  return render(
    <MemoryRouter initialEntries={['/onboarding']}>
      <Routes>
        <Route path="/onboarding" element={<AdminOnboardingPage />} />
        <Route path="/login" element={<div>Admin Login Target</div>} />
        <Route path="/" element={<div>Home Target</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminOnboardingPage (Register Company -> Admin Signup)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    registerCompanyMock.mockReset();
    resumeOnboardingMock.mockReset();
    adminSignupMock.mockReset();
  });

  it('completes Step 1 company registration and Step 2 admin signup cleanly', async () => {
    registerCompanyMock.mockResolvedValueOnce({
      organization: {
        id: 42,
        name: 'Mustafa Pattiwala',
        slug: 'mustafa-pattiwala',
        company_code: 'CMP-7K9M-2P4X',
      },
      company_id: 'CMP-7K9M-2P4X',
      onboarding_token: 'tok-abc-123',
      message: 'Company created',
    });
    adminSignupMock.mockResolvedValueOnce({
      user: { id: 9, email: 'admin@company.com', role: 'admin' },
      organization: { id: 42, name: 'Mustafa Pattiwala', slug: 'mustafa-pattiwala' },
      requires_login: true,
      message: 'Admin account created',
    });

    renderOnboarding();

    expect(screen.getByText('W.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Register Company' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '< Back' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Company \/ Plant Name/i), {
      target: { value: 'Mustafa Pattiwala' },
    });
    fireEvent.change(screen.getByLabelText(/Industry/i), {
      target: { value: 'CNC Machining' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Admin Signup/i }));

    await waitFor(() => {
      expect(registerCompanyMock).toHaveBeenCalledWith({
        name: 'Mustafa Pattiwala',
        industry: 'CNC Machining',
        location: '',
        contact_email: '',
      });
    });

    expect(await screen.findByRole('heading', { name: 'Admin Signup' })).toBeInTheDocument();
    expect(screen.getByText('Company Tenant Registered')).toBeInTheDocument();
    expect(screen.getByText('Mustafa Pattiwala')).toBeInTheDocument();
    expect(screen.getByText('Company ID: CMP-7K9M-2P4X')).toBeInTheDocument();
    expect(screen.queryByText('8+ characters')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Admin Full Name/i), {
      target: { value: 'Jordan Vance' },
    });
    fireEvent.change(screen.getByLabelText(/Admin Work Email/i), {
      target: { value: 'admin@company.com' },
    });
    // Verify hidden password rules still trigger clear alerts when violated
    fireEvent.change(screen.getByLabelText(/^Password \*/i), {
      target: { value: 'weak' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Password \*/i), {
      target: { value: 'weak' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Complete Admin Signup/i }));

    const pwdAlerts = await screen.findAllByRole('alert');
    expect(
      pwdAlerts.some((el) =>
        el.textContent?.includes('Password must include at least 8 characters, an uppercase letter, a number.')
      )
    ).toBe(true);
    expect(adminSignupMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^Password \*/i), {
      target: { value: 'StrongPass1' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Password \*/i), {
      target: { value: 'StrongPass1' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Complete Admin Signup/i }));

    await waitFor(() => {
      expect(adminSignupMock).toHaveBeenCalledWith({
        onboarding_token: 'tok-abc-123',
        full_name: 'Jordan Vance',
        email: 'admin@company.com',
        phone_number: '',
        password: 'StrongPass1',
        password_confirm: 'StrongPass1',
      });
    });

    expect(await screen.findByText('Admin Login Target')).toBeInTheDocument();
  });

  it('displays normalized backend validation errors clearly', async () => {
    registerCompanyMock.mockRejectedValueOnce(
      new AxiosError('Validation failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
        data: {
          success: false,
          error: {
            code: 'validation_error',
            status_code: 400,
            message: 'Company name must be at least 2 characters.',
            details: { name: ['Company name must be at least 2 characters.'] },
          },
        },
      })
    );

    renderOnboarding();
    fireEvent.change(screen.getByLabelText(/Company \/ Plant Name/i), {
      target: { value: 'AB' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Admin Signup/i }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((el) => el.textContent?.includes('Company name must be at least 2 characters.'))).toBe(true);
  });

  it('requires both Company Name and empty-placeholder Company ID when resuming Admin Signup', async () => {
    resumeOnboardingMock.mockResolvedValueOnce({
      organization: {
        id: 55,
        name: 'Pending Corp',
        slug: 'pending-corp',
        company_code: 'CMP-9X4A-8M2Q',
      },
      company_id: 'CMP-9X4A-8M2Q',
      onboarding_token: 'tok-resume-55',
      message: 'Resuming Admin signup for "Pending Corp".',
    });

    renderOnboarding();

    fireEvent.click(screen.getByRole('button', { name: /^2\s*Admin Signup$/i }));

    const companyInput = await screen.findByLabelText(/Registered Company Name/i);
    const idInput = screen.getByLabelText(/Company ID/i);
    expect(idInput).toHaveValue('');
    expect(idInput).toHaveAttribute('placeholder', '');

    fireEvent.change(companyInput, { target: { value: 'Pending Corp' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Admin Signup/i }));

    const alerts = await screen.findAllByRole('alert');
    expect(
      alerts.some((el) =>
        el.textContent?.includes('Enter the Company ID assigned during registration.')
      )
    ).toBe(true);
    expect(resumeOnboardingMock).not.toHaveBeenCalled();

    fireEvent.change(idInput, { target: { value: 'CMP-9X4A-8M2Q' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Admin Signup/i }));

    await waitFor(() => {
      expect(resumeOnboardingMock).toHaveBeenCalledWith({
        name: 'Pending Corp',
        company_id: 'CMP-9X4A-8M2Q',
      });
    });

    expect(await screen.findByText('Company Tenant Registered')).toBeInTheDocument();
    expect(screen.getByText('Pending Corp')).toBeInTheDocument();
    expect(screen.getByText('Company ID: CMP-9X4A-8M2Q')).toBeInTheDocument();
  });
});
