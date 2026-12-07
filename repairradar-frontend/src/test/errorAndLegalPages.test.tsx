import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { AuthProvider } from '@/store/authStore';
import { normalizeApiError } from '@/api/client';
import { clearRecentErrorLogs, getRecentErrorLogs } from '@/lib/errorLogger';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { AppErrorBoundary } from '@/components/common/AppErrorBoundary';
import { NotFoundPage } from '@/pages/public/NotFoundPage';
import { PrivacyPolicyPage } from '@/pages/public/PrivacyPolicyPage';
import { TermsPage } from '@/pages/public/TermsPage';

function BombComponent(): never {
  throw new Error('Synthetic runtime failure');
}

describe('Enterprise Error Handling, Telemetry, 404, Privacy, and Terms', () => {
  beforeEach(() => {
    clearRecentErrorLogs();
  });

  it('scrubs raw server internals and logs structured incident references', () => {
    const axiosErr = new AxiosError(
      'Request failed with status code 500',
      'ERR_BAD_RESPONSE',
      { url: '/api/v1/auth/google/?token=secret123' } as any,
      undefined,
      {
        status: 500,
        statusText: 'Internal Server Error',
        headers: {},
        config: { url: '/api/v1/auth/google/?token=secret123' } as any,
        data: {
          detail:
            'Traceback (most recent call last): OperationalError at /app/views.py: password_hash',
        },
      }
    );

    const normalized = normalizeApiError(axiosErr);
    expect(normalized.status).toBe(500);
    expect(normalized.errorCodeLabel).toBe('ERR_SERVER_500');
    expect(normalized.referenceId).toMatch(/^WPL-/);
    expect(normalized.message).not.toMatch(/Traceback|OperationalError|views\.py/i);
    expect(normalized.message).toBe(
      'We could not complete your request due to a temporary server issue.'
    );

    const logs = getRecentErrorLogs();
    expect(logs.length).toBe(1);
    expect(logs[0].referenceId).toBe(normalized.referenceId);
    expect(logs[0].endpoint).toBe('/api/v1/auth/google/?token=[redacted]');
  });

  it('renders ErrorAlert on a clean neutral surface without exposing error codes or Ref IDs in UI', () => {
    const { container } = render(
      <ErrorAlert
        title="Workspace Account Not Found"
        message="No Company Admin account is associated with this Google email address."
        hint="Register your company workspace first."
      />
    );

    const alert = container.querySelector('[role="alert"]');
    expect(alert).toHaveClass('bg-white');
    expect(alert?.className).not.toMatch(/bg-\[#FCF7F7\]|bg-\[#FEF2F2\]|border-l-\[3px\]/);
    expect(screen.getByText('Workspace Account Not Found')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ERR_|Ref:\s*WPL-/);
  });

  it('catches unhandled UI exceptions cleanly inside AppErrorBoundary without internal codes', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <AppErrorBoundary>
        <BombComponent />
      </AppErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ERR_UI_RENDER|Ref:\s*WPL-/);
    expect(screen.getByRole('button', { name: /Reload Page/i })).toBeInTheDocument();
    expect(getRecentErrorLogs().length).toBe(1);
    expect(getRecentErrorLogs()[0].code).toBe('ERR_UI_RENDER');
    spy.mockRestore();
  });

  it('renders custom WAPOL 404 page without legacy RepairRadar brand or em dashes', () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/nonexistent-route']}>
            <NotFoundPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText('404 NOT FOUND')).toBeInTheDocument();
    expect(screen.getByText('We could not find that page')).toBeInTheDocument();
    expect(screen.getByText(/\/nonexistent-route/)).toBeInTheDocument();
    expect(screen.queryByText(/RepairRadar/i)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('\u2014');
  });

  it('renders updated WAPOL Privacy Policy and Terms & Conditions pages cleanly', () => {
    const queryClient = new QueryClient();
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/privacy']}>
            <PrivacyPolicyPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );
    expect(screen.getByRole('heading', { name: 'Privacy Policy' })).toBeInTheDocument();
    expect(screen.queryByText(/RepairRadar/i)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('\u2014');
    unmount();

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/terms']}>
            <TermsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );
    expect(screen.getByRole('heading', { name: 'Terms & Conditions' })).toBeInTheDocument();
    expect(screen.queryByText(/RepairRadar/i)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('\u2014');
  });
});
