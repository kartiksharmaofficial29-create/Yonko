import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout/AppShell';
import { OperationsDashboardPage } from '@/pages/app/OperationsDashboardPage';

const getOverviewMock = vi.fn();
const listTicketsMock = vi.fn();
const listTechsMock = vi.fn();
const getAnalyticsOverviewMock = vi.fn();
const listMachinesMock = vi.fn();
const getMyAvailabilityMock = vi.fn();
const getNotificationsMock = vi.fn();
const markNotificationsReadMock = vi.fn();
const exportCsvMock = vi.fn();
const getReportBundleMock = vi.fn();

let mockAuthUser: any = {
  id: 15,
  full_name: 'stomp',
  email: 'party@gmail.com',
  role: 'admin',
  organization_name: 'blomer',
};

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: mockAuthUser,
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock('@/api/services', () => ({
  dashboardService: {
    getOverview: (...args: any[]) => getOverviewMock(...args),
  },
  ticketsService: {
    list: (...args: any[]) => listTicketsMock(...args),
  },
  techniciansService: {
    list: (...args: any[]) => listTechsMock(...args),
    getMyAvailability: (...args: any[]) => getMyAvailabilityMock(...args),
    updateMyAvailability: vi.fn(),
  },
  analyticsService: {
    getOverview: (...args: any[]) => getAnalyticsOverviewMock(...args),
    exportPdf: vi.fn().mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' })),
    exportCsv: (...args: any[]) => exportCsvMock(...args),
    getReportBundle: (...args: any[]) => getReportBundleMock(...args),
    getNotifications: (...args: any[]) => getNotificationsMock(...args),
    markNotificationsRead: (...args: any[]) => markNotificationsReadMock(...args),
  },
  machinesService: {
    list: (...args: any[]) => listMachinesMock(...args),
  },
}));

function renderOverviewWithShell() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<OperationsDashboardPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('WAPOL SaaS Overview Dashboard & AppShell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 15,
      full_name: 'stomp',
      email: 'party@gmail.com',
      role: 'admin',
      organization_name: 'blomer',
    };
    getOverviewMock.mockResolvedValue({
      total_tickets: 0,
      open_tickets: 0,
      assigned_tickets: 0,
      in_progress_tickets: 0,
      resolved_tickets: 0,
      overdue_tickets: 0,
      active_technicians_count: 0,
      operational_machines_count: 0,
      pending_reports_count: 0,
    });
    listTicketsMock.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    listTechsMock.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    getAnalyticsOverviewMock.mockResolvedValue({
      time_window_days: 7,
      total_tickets: 0,
      tickets_by_status: {},
      tickets_by_category: {},
      tickets_by_priority: {},
      tickets_trend_daily: [],
      avg_resolution_time_hours: 0,
      common_symptoms: [],
      common_components: [],
    });
    listMachinesMock.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    let mockNotifications = [
      {
        id: 99,
        actor: 22,
        actor_name: 'Maya Sup',
        actor_role: 'supervisor',
        title: 'Work Order Assigned: TK-2026-001',
        message: 'TK-2026-001 (CNC Mill) was assigned to Hasan Tech.',
        category: 'ticket',
        link_url: '/tickets/1',
        is_read: false,
        created_at: '2026-12-05T10:00:00Z',
      },
    ];
    getNotificationsMock.mockImplementation(async (params?: { status?: 'all' | 'unread' }) => {
      const unreadCount = mockNotifications.filter((n) => !n.is_read).length;
      const results =
        params?.status === 'unread'
          ? mockNotifications.filter((n) => !n.is_read)
          : mockNotifications;
      return {
        unread_count: unreadCount,
        results,
      };
    });
    markNotificationsReadMock.mockImplementation(
      async (payload: { notification_id?: number; mark_all?: boolean }) => {
        if (payload.mark_all) {
          mockNotifications = mockNotifications.map((n) => ({ ...n, is_read: true }));
        } else if (payload.notification_id) {
          mockNotifications = mockNotifications.map((n) =>
            n.id === payload.notification_id ? { ...n, is_read: true } : n
          );
        }
        return { unread_count: mockNotifications.filter((n) => !n.is_read).length };
      }
    );
    exportCsvMock.mockResolvedValue(new Blob(['WAPOL'], { type: 'text/csv' }));
    getReportBundleMock.mockResolvedValue({
      organization_name: 'blomer',
      generated_at: '2026-12-05T10:00:00Z',
      time_window_days: 7,
      summary: {
        total_tickets: 0,
        open_tickets: 0,
        assigned_tickets: 0,
        in_progress_tickets: 0,
        resolved_tickets: 0,
        overdue_tickets: 0,
        active_technicians_count: 0,
        operational_machines_count: 0,
        pending_reports_count: 0,
      },
      overview: {
        time_window_days: 7,
        total_tickets: 0,
        tickets_by_status: {},
        tickets_by_category: {},
        tickets_by_priority: {},
        tickets_trend_daily: [],
        avg_resolution_time_hours: 0,
        common_symptoms: [],
        common_components: [],
      },
      tickets: [],
      technicians: [],
    });
    getMyAvailabilityMock.mockResolvedValue({
      technician_id: 9,
      name: 'Hasan Tech',
      employee_code: 'TECH-0009',
      availability: 'available',
      status_note: '',
      status_updated_at: null,
      active_tickets_count: 0,
    });
  });

  it('renders Admin Overview with dark charcoal sidebar, clean header, KPI row, empty panels, and 3 bottom analytics cards', async () => {
    renderOverviewWithShell();

    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.queryByTestId('company-workspace-banner')).not.toBeInTheDocument();

    const sidebar = screen.getByTestId('app-sidebar');
    expect(sidebar.className).toContain('bg-[#212121]');
    expect(screen.getByText('MENU')).toBeInTheDocument();
    expect(screen.getByText('PREFERENCES')).toBeInTheDocument();
    expect(screen.getByText('stomp')).toBeInTheDocument();
    expect(screen.getByText(/admin · blomer/i)).toBeInTheDocument();

    expect(screen.getByText('Hi, stomp')).toBeInTheDocument();
    expect(screen.getByTestId('header-company-badge')).toHaveTextContent('blomer');
    expect(screen.getByTestId('header-company-badge').querySelector('.rounded-full')).toBeNull();
    expect(screen.getByText('Welcome back to Dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('overview-date-pill')).toBeInTheDocument();
    expect(screen.getByTestId('overview-date-pill').tagName).toBe('DIV');
    expect(
      screen.getByPlaceholderText('Search work orders, machines, assets...')
    ).toBeInTheDocument();

    expect(screen.getByText('Open Work Orders')).toBeInTheDocument();
    expect(screen.getByText('In Progress Work')).toBeInTheDocument();
    expect(screen.getByText('Overdue (>48h Backlog)')).toBeInTheDocument();

    // Unread notification badge renders in top bar for cross-role alerts
    expect(await screen.findByTestId('notification-unread-badge')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Export report' })).toBeInTheDocument();

    expect(screen.getByText('Active Maintenance Work Orders')).toBeInTheDocument();
    expect(screen.getByText('Internal Technicians')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Add Technician/i })).toBeInTheDocument();

    expect(screen.getByText('Work Order Distribution')).toBeInTheDocument();
    expect(screen.getByText('Work Order Trend')).toBeInTheDocument();
    expect(screen.getByText('System Overview')).toBeInTheDocument();
    expect(screen.getByText('Operational Machines')).toBeInTheDocument();
    expect(screen.getByText('Active Technicians')).toBeInTheDocument();
    // Exact Dodolanku design uses compact summary distribution pills instead of donut ring chart
    expect(screen.queryByRole('img', { name: /Work Order Distribution total/i })).not.toBeInTheDocument();
  });

  it('renders Supervisor Overview with identical Dodolanku structure and without Admin-only Add Technician button', async () => {
    mockAuthUser = {
      id: 22,
      full_name: 'Maya Sup',
      email: 'maya@blomer.local',
      role: 'supervisor',
      organization_name: 'blomer',
    };

    renderOverviewWithShell();

    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByText('Hi, Maya Sup')).toBeInTheDocument();
    expect(screen.getByTestId('header-company-badge')).toHaveTextContent('blomer');
    expect(screen.getByTestId('overview-date-pill')).toBeInTheDocument();
    expect(screen.getByText('Active Maintenance Work Orders')).toBeInTheDocument();
    expect(screen.getByText('Internal Technicians')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Add Technician/i })).not.toBeInTheDocument();
    expect(screen.getByText('Work Order Distribution')).toBeInTheDocument();
    expect(screen.getByText('Work Order Trend')).toBeInTheDocument();
    expect(screen.getByText('System Overview')).toBeInTheDocument();
  });

  it('renders Technician Overview matching Dodolanku layout with KPI sparklines, tasks table, daily availability, and bottom charts', async () => {
    mockAuthUser = {
      id: 31,
      full_name: 'Hasan Tech',
      email: 'hasan@blomer.local',
      role: 'technician',
      organization_name: 'blomer',
      technician_profile_id: 9,
      technician_availability: 'available',
    };

    renderOverviewWithShell();

    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByText('Hi, Hasan Tech')).toBeInTheDocument();
    expect(screen.getByTestId('header-company-badge')).toHaveTextContent('blomer');
    expect(screen.getByTestId('overview-date-pill')).toBeInTheDocument();
    expect(screen.getByText('My Active Work Orders')).toBeInTheDocument();
    expect(screen.getByText('Currently In Progress')).toBeInTheDocument();
    expect(screen.getByText('Resolved in Period')).toBeInTheDocument();

    expect(screen.getByText('My Assigned Maintenance Tasks')).toBeInTheDocument();
    expect(await screen.findByText('Daily Work Availability Status')).toBeInTheDocument();
    expect(screen.getByText('Work Distribution')).toBeInTheDocument();
    expect(screen.getByText('Work Queue Trend')).toBeInTheDocument();
    expect(screen.getByText('Workload Overview')).toBeInTheDocument();
  });

  it('marks individual notification or all notifications read without auto-clearing on open', async () => {
    renderOverviewWithShell();

    const badge = await screen.findByTestId('notification-unread-badge');
    expect(badge).toHaveTextContent('1');

    const bellButton = screen.getByRole('button', { name: /Operational notifications/i });
    fireEvent.click(bellButton);

    // Opening the panel preserves unread state until user interacts
    expect(markNotificationsReadMock).not.toHaveBeenCalled();
    expect(await screen.findByRole('dialog', { name: /Notifications panel/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mark all as read/i }));

    await waitFor(() => {
      expect(markNotificationsReadMock).toHaveBeenCalledWith({ mark_all: true });
      expect(screen.queryByTestId('notification-unread-badge')).not.toBeInTheDocument();
    });
  });
});
