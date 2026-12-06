import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FaultReportsListPage } from '@/pages/app/FaultReportsListPage';
import { NewFaultReportPage } from '@/pages/app/NewFaultReportPage';
import { MachinesPage } from '@/pages/app/MachinesPage';

const listReportsMock = vi.fn();
const discardReportMock = vi.fn();
const createReportMock = vi.fn();
const getReportByIdMock = vi.fn();
const listMachinesMock = vi.fn();
const createMachineMock = vi.fn();

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      full_name: 'Maya Supervisor',
      email: 'maya@blomer.local',
      role: 'admin',
      organization_name: 'blomer',
    },
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock('@/api/services', () => ({
  faultReportsService: {
    list: (...args: any[]) => listReportsMock(...args),
    discard: (...args: any[]) => discardReportMock(...args),
    create: (...args: any[]) => createReportMock(...args),
    getById: (...args: any[]) => getReportByIdMock(...args),
    reviewReport: vi.fn(),
    analyzeReport: vi.fn(),
    convertToTicket: vi.fn(),
  },
  machinesService: {
    list: (...args: any[]) => listMachinesMock(...args),
    create: (...args: any[]) => createMachineMock(...args),
    update: vi.fn(),
    remove: vi.fn(),
    getRecentTickets: vi.fn().mockResolvedValue([]),
  },
}));

function renderPage(ui: React.ReactElement, initialPath = '/reports') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/reports" element={ui} />
          <Route path="/reports/new" element={ui} />
          <Route path="/machines" element={ui} />
          <Route path="/tickets/:id" element={<div>Ticket Detail</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Standardized Fault Reports & Machines Connectivity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listMachinesMock.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 7,
          name: 'Haas VF-4 CNC',
          machine_type: 'CNC Mill',
          location: 'Bay 2',
          status: 'operational',
          criticality: 'high',
          notes: 'Primary mill',
        },
      ],
    });
    listReportsMock.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 42,
          machine: 7,
          machine_name: 'Haas VF-4 CNC',
          machine_location: 'Bay 2',
          raw_text: 'Spindle overheating during high RPM pass',
          status: 'analyzed',
          final_category: 'mechanical',
          final_priority: 'high',
          created_at: '2026-12-05T09:00:00Z',
        },
      ],
    });
    discardReportMock.mockResolvedValue(undefined);
    createMachineMock.mockResolvedValue({
      id: 8,
      name: 'Press Line 2',
      machine_type: 'Hydraulic Press',
      status: 'under_maintenance',
      criticality: 'medium',
    });
  });

  it('renders clean Fault Reports list without jargon eyebrows and wires discard button', async () => {
    renderPage(<FaultReportsListPage />, '/reports');

    expect(await screen.findByText('Haas VF-4 CNC')).toBeInTheDocument();
    expect(screen.queryByText(/02 \/\//)).not.toBeInTheDocument();

    const discardBtn = screen.getByRole('button', { name: /Discard report FR-42/i });
    fireEvent.click(discardBtn);

    const confirmBtn = await screen.findByRole('button', { name: 'Discard Report' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(discardReportMock).toHaveBeenCalledWith(42);
    });
  });

  it('renders standardized New Fault Report intake without RepairRadar or AI sparkles copy', async () => {
    renderPage(<NewFaultReportPage />, '/reports/new');

    expect(await screen.findByRole('heading', { name: 'New Fault Report' })).toBeInTheDocument();
    expect(screen.getByText('1. Fault Intake')).toBeInTheDocument();
    expect(screen.getByText('2. Triage Review & Work Order')).toBeInTheDocument();
    expect(screen.queryByText(/RepairRadar/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/STEP 01 \/\//)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit & Extract Triage/i })).toBeInTheDocument();
  });

  it('submits Machine payload matching Django MachineSerializer (machine_type, notes, operational)', async () => {
    renderPage(<MachinesPage />, '/machines');

    expect(await screen.findByText('Haas VF-4 CNC')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Machine/i }));

    fireEvent.change(screen.getByPlaceholderText('e.g. Haas VF-4 Machining Center'), {
      target: { value: 'Press Line 2' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. Vertical CNC Mill'), {
      target: { value: 'Hydraulic Press' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Register Machine' }));

    await waitFor(() => {
      expect(createMachineMock).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Press Line 2',
          machine_type: 'Hydraulic Press',
          status: 'operational',
          criticality: 'medium',
        })
      );
    });
  });

  it('auto-corrects spelling mistakes in description and summary after NLP analysis', async () => {
    getReportByIdMock.mockResolvedValueOnce({
      id: 99,
      machine: 7,
      machine_name: 'Haas VF-4 CNC',
      raw_text: 'CNC spindl makng grnding noice and viberation',
      normalized_text: 'CNC spindle making grinding noise and vibration',
      status: 'analyzed',
      final_category: 'mechanical',
      final_priority: 'high',
      nlp_analysis: {
        component: 'spindle',
        symptoms: ['grinding noise', 'vibration'],
        production_impact: 'slowdown',
        suggested_category: 'mechanical',
        suggested_priority: 'high',
        confidence: 0.91,
        explanation: 'Category suggested as MECHANICAL.',
        normalized_text: 'CNC spindle making grinding noise and vibration',
        spelling_corrections: [
          { from: 'spindl', to: 'spindle' },
          { from: 'makng', to: 'making' },
          { from: 'grnding', to: 'grinding' },
          { from: 'noice', to: 'noise' },
          { from: 'viberation', to: 'vibration' },
        ],
      },
      created_at: '2026-12-06T10:00:00Z',
    });

    renderPage(<NewFaultReportPage />, '/reports/new?reportId=99');

    expect(await screen.findByTestId('corrected-fault-summary')).toHaveTextContent(
      'CNC spindle making grinding noise and vibration'
    );
    expect(screen.getByTestId('nlp-spelling-corrections')).toHaveTextContent('spindl -> spindle');
    expect(screen.getByLabelText(/Fault Description/i)).toHaveValue(
      'CNC spindle making grinding noise and vibration'
    );
  });
});
