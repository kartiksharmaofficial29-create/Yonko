import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TechnicianAvailabilityCard } from '@/components/technicians/TechnicianAvailabilityCard';
import { TechnicianMatchingPanel } from '@/components/tickets/TechnicianMatchingPanel';
import type { Ticket } from '@/types';

const getMyAvailabilityMock = vi.fn();
const updateMyAvailabilityMock = vi.fn();
const getTechnicianMatchesMock = vi.fn();
const assignTechnicianMock = vi.fn();
const refreshUserMock = vi.fn();

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: {
      id: 21,
      full_name: 'Hasan Tech',
      email: 'hasan@plant.local',
      role: 'technician',
      technician_profile_id: 9,
      technician_availability: 'available',
      technician_status_note: '',
    },
    refreshUser: refreshUserMock,
  }),
}));

vi.mock('@/api/services', () => ({
  techniciansService: {
    getMyAvailability: (...args: any[]) => getMyAvailabilityMock(...args),
    updateMyAvailability: (...args: any[]) => updateMyAvailabilityMock(...args),
  },
  ticketsService: {
    getTechnicianMatches: (...args: any[]) => getTechnicianMatchesMock(...args),
    assignTechnician: (...args: any[]) => assignTechnicianMock(...args),
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Technician Daily Availability & NLP Deprioritization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    refreshUserMock.mockResolvedValue(undefined);
    getMyAvailabilityMock.mockResolvedValue({
      technician_id: 9,
      name: 'Hasan Tech',
      employee_code: 'TECH-0021',
      availability: 'available',
      status_note: '',
      status_updated_at: null,
      active_tickets_count: 1,
    });
    updateMyAvailabilityMock.mockResolvedValue({
      technician_id: 9,
      name: 'Hasan Tech',
      employee_code: 'TECH-0021',
      availability: 'inactive',
      status_note: 'Off shift today',
      status_updated_at: '2026-12-05T10:45:00Z',
      active_tickets_count: 1,
    });
  });

  it('lets technician switch status between Active, Unavailable, and Inactive with optional reason note', async () => {
    renderWithQuery(<TechnicianAvailabilityCard />);

    expect(await screen.findByText('Daily Work Availability Status')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Active$/i })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /^Unavailable$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /^Inactive$/i }));
    const noteInput = screen.getByLabelText(/Status Reason \/ Shift Note/i);
    fireEvent.change(noteInput, { target: { value: 'Off shift today' } });

    fireEvent.click(screen.getByRole('button', { name: /Update Daily Status/i }));

    await waitFor(() => {
      expect(updateMyAvailabilityMock).toHaveBeenCalledWith({
        availability: 'inactive',
        status_note: 'Off shift today',
      });
    });
    expect(refreshUserMock).toHaveBeenCalled();
  });

  it('clearly flags inactive and unavailable technicians as excluded from NLP search in matching panel', async () => {
    getTechnicianMatchesMock.mockResolvedValue([
      {
        technician_id: 10,
        name: 'Amina Active',
        match_score: 74,
        availability: 'available',
        eligible_for_semantic_match: true,
        matched_skills: ['CNC Spindle'],
        matched_machine_expertise: ['CNC Mill'],
        current_active_tickets: 0,
        rank: 1,
        recommended: true,
        reasons: ['Currently available for assignment', 'Zero active backlog'],
      },
      {
        technician_id: 9,
        name: 'Hasan Tech',
        match_score: 0,
        availability: 'inactive',
        status_note: 'Off shift today',
        eligible_for_semantic_match: false,
        matched_skills: [],
        matched_machine_expertise: [],
        current_active_tickets: 1,
        rank: 2,
        recommended: false,
        reasons: [
          'Excluded from NLP semantic search: Technician marked status as Inactive (lowest priority).',
          'Status note: Off shift today',
        ],
      },
    ]);

    const ticket = {
      id: 42,
      ticket_number: 'TKT-0042',
      title: 'CNC spindle vibration',
      description: 'Spindle bearing noise',
      machine: 1,
      category: 'mechanical',
      priority: 'high',
      status: 'open',
      created_at: '2026-12-05T09:00:00Z',
      updated_at: '2026-12-05T09:00:00Z',
    } as Ticket;

    renderWithQuery(<TechnicianMatchingPanel ticket={ticket} canAssign />);

    expect(await screen.findByText('Amina Active')).toBeInTheDocument();
    expect(screen.getByText('Recommended Match')).toBeInTheDocument();
    expect(screen.getByText('Hasan Tech')).toBeInTheDocument();
    expect(screen.getByText(/Excluded from NLP Search · Lowest Priority/i)).toBeInTheDocument();
    expect(screen.getByText('Match Score: 0 (Deprioritized)')).toBeInTheDocument();
  });
});
