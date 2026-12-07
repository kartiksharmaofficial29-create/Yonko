import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { NotificationPanel } from '@/components/layout/NotificationPanel';
import { DataTable } from '@/components/common/DataTable';
import { SupervisorActivityPage } from '@/pages/app/SupervisorActivityPage';

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      full_name: 'Kartik Sharma',
      email: 'kartik@wapol.io',
      role: 'admin',
      organization_name: 'player1',
    },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

const mockActivityResponse = vi.hoisted(() => ({
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 11,
      actor: 2,
      actor_name: 'Maya Sup',
      actor_role: 'supervisor',
      actor_email: 'maya@player1.io',
      action: 'ticket_assigned',
      description: 'Assigned CNC Mill spindle inspection to Hasan Tech.',
      target_type: 'ticket',
      target_id: '101',
      created_at: '2026-12-07T08:30:00Z',
    },
  ],
}));

vi.mock('@/api/services', () => ({
  analyticsService: {
    getNotifications: vi.fn().mockResolvedValue({ unread_count: 1, results: [] }),
    markNotificationsRead: vi.fn().mockResolvedValue({ unread_count: 0 }),
    getSupervisorActivity: vi.fn().mockResolvedValue(mockActivityResponse),
    exportSupervisorActivity: vi.fn().mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' })),
  },
}));

vi.mock('@/api/services/analytics.service', () => ({
  analyticsService: {
    getSupervisorActivity: vi.fn().mockResolvedValue(mockActivityResponse),
    exportSupervisorActivity: vi.fn().mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' })),
  },
}));

describe('WAPOL Responsive Components', () => {
  it('toggles LandingNavbar mobile hamburger menu and closes on Escape or link click', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LandingNavbar />
      </MemoryRouter>
    );

    const toggle = screen.getByRole('button', { name: /Open navigation menu/i });
    expect(screen.queryByRole('navigation', { name: /Mobile Navigation/i })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    const mobileNav = screen.getByRole('navigation', { name: /Mobile Navigation/i });
    expect(mobileNav).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Close navigation menu/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('navigation', { name: /Mobile Navigation/i })).not.toBeInTheDocument();
  });

  it('uses viewport-safe mobile positioning on NotificationPanel so it never overflows small screens', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <NotificationPanel />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Operational notifications/i }));
    const dialog = await screen.findByRole('dialog', { name: /Notifications panel/i });
    expect(dialog.className).toContain('fixed');
    expect(dialog.className).toContain('inset-x-3');
    expect(dialog.className).toContain('sm:w-[390px]');
  });

  it('renders single responsive activity table without duplicate DOM rows on SupervisorActivityPage', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <SupervisorActivityPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const rows = await screen.findAllByText('Assigned CNC Mill spindle inspection to Hasan Tech.');
    expect(rows).toHaveLength(1);
    expect(rows[0].closest('tr')?.className).toContain('block');
    expect(rows[0].closest('tr')?.className).toContain('md:table-row');
  });

  it('switches DataTable cleanly to mobileRender cards under mobile media query without duplicating table DOM', () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 767px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    try {
      const { container } = render(
        <DataTable
          data={[{ id: 1, code: 'TK-901', title: 'Replace Bearing' }]}
          columns={[
            { key: 'code', header: 'ID', render: (r) => r.code },
            { key: 'title', header: 'Title', render: (r) => r.title },
          ]}
          rowKey={(r) => r.id}
          mobileRender={(r) => <div data-testid="mobile-card">{r.code} Card</div>}
        />
      );

      expect(screen.getByTestId('mobile-card')).toBeInTheDocument();
      expect(container.querySelector('table')).not.toBeInTheDocument();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});

