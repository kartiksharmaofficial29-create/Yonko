import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TechniciansPage } from '@/pages/app/TechniciansPage';
import { TicketDetailPage } from '@/pages/app/TicketDetailPage';
import { AnalyticsPage } from '@/pages/app/AnalyticsPage';

const listTechniciansMock = vi.fn();
const getSkillsMock = vi.fn();
const createSkillMock = vi.fn();
const getTicketByIdMock = vi.fn();
const getAuditReportMock = vi.fn();
const exportAuditReportPdfMock = vi.fn();
const exportAnalyticsPdfMock = vi.fn();
const exportAnalyticsExcelMock = vi.fn();
const exportAnalyticsCsvMock = vi.fn();
const getAnalyticsReportBundleMock = vi.fn();

let mockUser: any = {
  id: 1,
  full_name: 'Plant Admin',
  email: 'admin@wapol.local',
  role: 'admin',
  organization_name: 'WAPOL Robotics',
};

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: mockUser,
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock('@/api/services', () => ({
  techniciansService: {
    list: (...args: any[]) => listTechniciansMock(...args),
    getSkills: (...args: any[]) => getSkillsMock(...args),
    createSkill: (...args: any[]) => createSkillMock(...args),
    deleteSkill: vi.fn(),
    updateSkills: vi.fn().mockResolvedValue({}),
    getWorkload: vi.fn().mockResolvedValue({ active_tickets: [] }),
    create: vi.fn(),
    update: vi.fn(),
  },
  ticketsService: {
    getById: (...args: any[]) => getTicketByIdMock(...args),
    getAuditReport: (...args: any[]) => getAuditReportMock(...args),
    exportAuditReportPdf: (...args: any[]) => exportAuditReportPdfMock(...args),
    exportAuditReportCsv: vi.fn().mockResolvedValue(new Blob(['csv'])),
    getTechnicianMatches: vi.fn().mockResolvedValue([]),
    updateFields: vi.fn(),
    transitionStatus: vi.fn(),
    addNote: vi.fn(),
    closeTicket: vi.fn(),
    assignTechnician: vi.fn(),
  },
  analyticsService: {
    getOverview: vi.fn().mockResolvedValue({
      time_window_days: 30,
      total_tickets: 1,
      tickets_by_status: {},
      tickets_by_category: {},
      tickets_by_priority: {},
      tickets_trend_daily: [],
      avg_resolution_time_hours: 1.5,
      common_symptoms: [],
      common_components: [],
    }),
    getNlpPerformance: vi.fn().mockResolvedValue({
      success_rate_percent: 99,
      avg_confidence: 0.9,
      gemini_utilization_percent: 50,
      gemini_enriched_count: 1,
      supervisor_review_rate_percent: 100,
    }),
    exportExcel: (...args: any[]) => exportAnalyticsExcelMock(...args),
    exportPdf: (...args: any[]) => exportAnalyticsPdfMock(...args),
    exportCsv: (...args: any[]) => exportAnalyticsCsvMock(...args),
    getReportBundle: (...args: any[]) => getAnalyticsReportBundleMock(...args),
  },
}));

function renderWithClient(ui: React.ReactElement, route = '/technicians') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/technicians" element={ui} />
          <Route path="/tickets/:id" element={ui} />
          <Route path="/analytics" element={ui} />
          <Route path="/tickets" element={<div>Tickets</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Technician Skills & Ticket Audit Report Downloads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = {
      id: 1,
      full_name: 'Plant Admin',
      email: 'admin@wapol.local',
      role: 'admin',
      organization_name: 'WAPOL Robotics',
    };
    listTechniciansMock.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 5,
          full_name: 'Hasan Tech',
          email: 'hasan@wapol.local',
          employee_code: 'TECH-0005',
          availability: 'available',
          skills: [{ id: 1, name: 'Hydraulics', category: 'Hydraulic' }],
          active_tickets_count: 1,
        },
      ],
    });
    getSkillsMock.mockResolvedValue([
      { id: 1, name: 'Hydraulics', category: 'Hydraulic', is_custom: false },
    ]);
    createSkillMock.mockResolvedValue({
      id: 99,
      name: 'Fanuc Servo Calibration',
      category: 'Mechanical',
      is_custom: true,
    });
    getTicketByIdMock.mockResolvedValue({
      id: 10,
      ticket_number: 'TK-2026-0010',
      title: 'Spindle bearing inspection',
      description: 'Excess vibration detected on Z-axis.',
      category: 'mechanical',
      priority: 'high',
      status: 'closed',
      machine_name: 'Haas VF-4',
      machine_location: 'Bay 1',
      created_by_name: 'Maya Sup',
      assigned_technician_name: 'Hasan Tech',
      resolution_note: 'Replaced bearing race and balanced spindle.',
      closed_at: '2026-12-06T09:00:00Z',
      created_at: '2026-12-05T09:00:00Z',
      events: [],
      evidence_images: [],
    });
    getAuditReportMock.mockResolvedValue({
      organization_name: 'WAPOL Robotics',
      generated_at: '2026-12-06T09:10:00Z',
      generated_by: { name: 'Plant Admin', role: 'admin' },
      ticket: {
        id: 10,
        ticket_number: 'TK-2026-0010',
        title: 'Spindle bearing inspection',
        description: 'Excess vibration detected on Z-axis.',
        category: 'mechanical',
        priority: 'high',
        status: 'closed',
        resolution_note: 'Replaced bearing race and balanced spindle.',
        created_at: '2026-12-05T09:00:00Z',
        assigned_at: null,
        started_at: null,
        resolved_at: null,
        closed_at: '2026-12-06T09:00:00Z',
        created_by_name: 'Maya Sup',
        created_by_role: 'supervisor',
        assigned_technician_name: 'Hasan Tech',
        assigned_technician_code: 'TECH-0005',
        assigned_technician_area: 'Bay 1',
        assigned_technician_skills: ['Hydraulics'],
      },
      metrics: {
        response_time_hours: 1.0,
        active_work_hours: 2.5,
        total_turnaround_hours: 4.0,
        event_count: 3,
        activity_log_count: 2,
      },
      machine: {
        id: 1,
        name: 'Haas VF-4',
        machine_type: 'CNC Mill',
        model_number: 'VF-4',
        serial_number: 'SN-101',
        location: 'Bay 1',
        criticality: 'high',
        status: 'operational',
      },
      fault_report: null,
      events: [],
      activity_logs: [],
    });
  });

  it('displays skill specializations and lets Admin create a manual custom skill during technician creation', async () => {
    renderWithClient(<TechniciansPage />, '/technicians');

    expect(await screen.findByText('Hasan Tech')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Provision Technician/i }));

    expect(await screen.findByText('Certified Skill Specializations')).toBeInTheDocument();
    expect(screen.getAllByText('Hydraulics').length).toBeGreaterThanOrEqual(2);

    const skillInput = screen.getByLabelText('New manual skill name');
    fireEvent.change(skillInput, { target: { value: 'Fanuc Servo Calibration' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Skill/i }));

    await waitFor(() => {
      expect(createSkillMock).toHaveBeenCalledWith({
        name: 'Fanuc Servo Calibration',
        category: 'Mechanical',
      });
    });
  });

  it('allows Supervisors to open Manage Skills and Edit Skills on TechniciansPage', async () => {
    mockUser = {
      id: 2,
      full_name: 'Maya Sup',
      email: 'maya@wapol.local',
      role: 'supervisor',
      organization_name: 'WAPOL Robotics',
    };

    renderWithClient(<TechniciansPage />, '/technicians');

    expect(await screen.findByText('Hasan Tech')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Provision Technician/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Manage Skills/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Skills/i })).toBeInTheDocument();
  });

  it('provides downloadable PDF Audit Report options on closed and active tickets', async () => {
    exportAuditReportPdfMock.mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pdf');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    renderWithClient(<TicketDetailPage />, '/tickets/10');

    expect(await screen.findByText(/TK-2026-0010/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Download Final Audit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excel \(\.xlsx\)/i })).not.toBeInTheDocument();

    const auditMenuTrigger = screen.getByRole('button', { name: /Download audit report/i });
    fireEvent.keyDown(auditMenuTrigger, { key: 'Enter' });

    const pdfOption = await screen.findByText(/Download PDF Audit \(\.pdf\)/i);
    fireEvent.click(pdfOption);

    await waitFor(() => {
      expect(exportAuditReportPdfMock).toHaveBeenCalledWith(10);
      expect(anchorClickSpy).toHaveBeenCalled();
    });

    createObjectUrlSpy.mockRestore();
    revokeObjectUrlSpy.mockRestore();
    anchorClickSpy.mockRestore();
  });

  it('spins only the clicked export button on AnalyticsPage without triggering sibling loaders', async () => {
    let resolveExcel!: (b: Blob) => void;
    exportAnalyticsExcelMock.mockReturnValue(
      new Promise<Blob>((resolve) => {
        resolveExcel = resolve;
      })
    );

    renderWithClient(<AnalyticsPage />, '/analytics');

    const excelBtn = await screen.findByRole('button', { name: /Export Excel/i });
    const pdfBtn = screen.getByRole('button', { name: /Download PDF/i });
    const csvBtn = screen.getByRole('button', { name: /Export CSV/i });

    fireEvent.click(excelBtn);

    expect(excelBtn).toHaveAttribute('aria-busy', 'true');
    expect(pdfBtn).not.toHaveAttribute('aria-busy', 'true');
    expect(csvBtn).not.toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Exporting Excel...').className).toContain('whitespace-nowrap');

    resolveExcel(new Blob(['xlsx']));
    await waitFor(() => {
      expect(excelBtn).not.toHaveAttribute('aria-busy', 'true');
    });
  });
});
