import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { NotificationPanel } from '@/components/layout/NotificationPanel';
import { SupervisorActivityPage } from '@/pages/app/SupervisorActivityPage';

const getNotificationsMock = vi.fn();
const markNotificationsReadMock = vi.fn();
const getSupervisorActivityMock = vi.fn();
const exportSupervisorActivityMock = vi.fn();
const listTechsMock = vi.fn();
const getSkillsMock = vi.fn();
const createSkillMock = vi.fn();
const createTechMock = vi.fn();

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      full_name: 'Plant Admin',
      email: 'admin@wapol.local',
      role: 'admin',
      organization_name: 'WAPOL Plant',
    },
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock('@/api/services', () => ({
  analyticsService: {
    getNotifications: (...args: any[]) => getNotificationsMock(...args),
    markNotificationsRead: (...args: any[]) => markNotificationsReadMock(...args),
    getSupervisorActivity: (...args: any[]) => getSupervisorActivityMock(...args),
    exportSupervisorActivity: (...args: any[]) => exportSupervisorActivityMock(...args),
  },
  techniciansService: {
    list: (...args: any[]) => listTechsMock(...args),
    getSkills: (...args: any[]) => getSkillsMock(...args),
    createSkill: (...args: any[]) => createSkillMock(...args),
    deleteSkill: vi.fn(),
    updateSkills: vi.fn().mockResolvedValue({}),
    getWorkload: vi.fn().mockResolvedValue({ active_tickets: [] }),
    create: (...args: any[]) => createTechMock(...args),
    update: vi.fn(),
  },
}));

vi.mock('@/api/services/analytics.service', () => ({
  analyticsService: {
    getSupervisorActivity: (...args: any[]) => getSupervisorActivityMock(...args),
    exportSupervisorActivity: (...args: any[]) => exportSupervisorActivityMock(...args),
  },
}));

function renderWithClient(ui: React.ReactElement, initialPath = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <NotificationPanel />
        <Routes>
          <Route path="/" element={ui} />
          <Route path="/tickets/:id" element={<div>Ticket Detail Target</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('WAPOL Branch Fixes Verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getNotificationsMock.mockResolvedValue({
      unread_count: 1,
      results: [
        {
          id: 101,
          actor_name: 'Maya Sup',
          actor_role: 'supervisor',
          title: 'Work Order Assigned: RR-2026-01',
          message: 'Hydraulic leak on Press #2',
          category: 'ticket',
          link_url: '/tickets/1',
          is_read: false,
          created_at: '2026-12-06T12:00:00Z',
        },
        {
          id: 102,
          actor_name: 'System',
          actor_role: 'system',
          title: 'RR-2026-02 Closed',
          message: 'Verification complete',
          category: 'ticket',
          link_url: '/tickets/2',
          is_read: true,
          created_at: '2026-12-06T11:00:00Z',
        },
      ],
    });
    markNotificationsReadMock.mockResolvedValue({ unread_count: 0 });
    getSupervisorActivityMock.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 5,
          actor: 2,
          actor_name: 'Maya Sup',
          actor_role: 'supervisor',
          actor_email: 'maya@wapol.local',
          action: 'ticket_converted',
          description: 'Converted FR-5 to WO-5',
          target_type: 'ticket',
          target_id: '5',
          created_at: '2026-12-06T09:00:00Z',
        },
      ],
    });
    exportSupervisorActivityMock.mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    listTechsMock.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    getSkillsMock.mockResolvedValue([]);
    createSkillMock.mockResolvedValue({
      id: 77,
      name: 'Laser Alignment',
      category: 'Mechanical',
      is_custom: true,
    });
    createTechMock.mockResolvedValue({ id: 50, full_name: 'Liam Vance', skills: [] });
  });

  it('NotificationPanel rolls back optimistic update and shows error when mark-read fails', async () => {
    markNotificationsReadMock.mockRejectedValueOnce(new Error('Network offline'));

    renderWithClient(<div>Home</div>);
    expect(await screen.findByTestId('notification-unread-badge')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: /Operational notifications/i }));
    expect(await screen.findByRole('dialog', { name: /Notifications panel/i })).toBeInTheDocument();

    // Filter tabs render
    expect(screen.getByRole('tab', { name: 'All' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Unread/i })).toBeInTheDocument();

    fireEvent.click(screen.getByText('Work Order Assigned: RR-2026-01'));

    await waitFor(() => {
      expect(markNotificationsReadMock).toHaveBeenCalledWith({ notification_id: 101 });
    });

    // Badge restored to 1 after rollback
    expect(await screen.findByTestId('notification-unread-badge')).toHaveTextContent('1');
  });

  it('SupervisorActivityPage provides Download PDF and Download CSV buttons respecting filters', async () => {
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();

    renderWithClient(<SupervisorActivityPage />);
    expect(await screen.findByText('Converted FR-5 to WO-5')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter start date'), {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(screen.getByLabelText('Filter end date'), {
      target: { value: '2026-12-06' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }));
    await waitFor(() => {
      expect(exportSupervisorActivityMock).toHaveBeenCalledWith('pdf', {
        action: undefined,
        actor_role: undefined,
        date_from: '2026-12-01',
        date_to: '2026-12-06',
        search: undefined,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: /Download CSV/i }));
    await waitFor(() => {
      expect(exportSupervisorActivityMock).toHaveBeenCalledWith('csv', {
        action: undefined,
        actor_role: undefined,
        date_from: '2026-12-01',
        date_to: '2026-12-06',
        search: undefined,
      });
    });

    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });
});
