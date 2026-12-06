import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import { normalizeListResponse } from './machines.service';
import type {
  AddTicketNoteRequest,
  AssignTicketRequest,
  TicketListParams,
  TransitionTicketRequest,
} from '../types';
import type {
  PaginatedResponse,
  TechnicianMatch,
  Ticket,
  TicketActivity,
  TicketAuditReportBundle,
} from '@/types';

export const ticketsService = {
  async list(params?: TicketListParams, signal?: AbortSignal): Promise<PaginatedResponse<Ticket>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    );
    // Align technician filter name if passed as technician_id
    if (cleanParams.technician_id && !cleanParams.assigned_technician) {
      cleanParams.assigned_technician = cleanParams.technician_id;
      delete cleanParams.technician_id;
    }
    const { data } = await apiClient.get<any>(API_ENDPOINTS.tickets.list, {
      params: cleanParams,
      signal,
    });
    return normalizeListResponse(data);
  },

  async getById(id: string | number, signal?: AbortSignal): Promise<Ticket> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.tickets.detail(id), { signal });
    const item = data.data || data;
    // Normalize events -> timeline if needed
    if (item.events && !item.timeline) {
      item.timeline = item.events;
    }
    return item;
  },

  async updateFields(id: string | number, payload: Partial<Ticket>): Promise<Ticket> {
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.tickets.detail(id), payload);
    return data.data || data;
  },

  async getTechnicianMatches(id: string | number, signal?: AbortSignal): Promise<TechnicianMatch[]> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.tickets.matches(id), { signal });
    const list = data.data || (Array.isArray(data) ? data : data.matches || []);
    return list.map((item: any, idx: number) => ({
      technician_id: item.technician_id,
      name: item.name || item.full_name,
      full_name: item.full_name || item.name,
      match_score: item.match_score,
      availability: item.availability,
      status_note: item.status_note,
      status_updated_at: item.status_updated_at,
      eligible_for_semantic_match: item.eligible_for_semantic_match,
      matched_skills: item.matched_skills || item.skills || [],
      matched_machine_expertise: item.matched_machine_expertise || item.machine_expertise || [],
      skills: item.skills || item.matched_skills || [],
      machine_expertise: item.machine_expertise || item.matched_machine_expertise || [],
      similar_tickets_handled: item.similar_tickets_handled ?? 0,
      current_active_tickets: item.current_active_tickets ?? item.active_ticket_count ?? 0,
      active_ticket_count: item.current_active_tickets ?? item.active_ticket_count ?? 0,
      reasons: item.reasons || item.explanation || [],
      explanation: item.explanation || item.reasons || [],
      rank: item.rank || idx + 1,
      recommended: item.recommended ?? (idx === 0),
    }));
  },

  async assignTechnician(id: string | number, payload: AssignTicketRequest): Promise<Ticket> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.tickets.assign(id), {
      technician_id: Number(payload.technician_id),
      note: payload.note || '',
    });
    return data.data || data;
  },

  async reassignTechnician(id: string | number, payload: AssignTicketRequest): Promise<Ticket> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.tickets.reassign(id), {
      technician_id: Number(payload.technician_id),
      note: payload.note || '',
    });
    return data.data || data;
  },

  async closeTicket(id: string | number, payload: { note: string }): Promise<Ticket> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.tickets.close(id), {
      note: payload.note,
    });
    return data.data || data;
  },

  async transitionStatus(id: string | number, payload: TransitionTicketRequest): Promise<Ticket> {
    const requestData = {
      status: payload.status,
      note: payload.note || undefined,
      resolution_note: payload.resolution_note || payload.resolution_notes || undefined,
    };
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.tickets.status(id), requestData);
    return data.data || data;
  },

  async addNote(id: string | number, payload: AddTicketNoteRequest): Promise<any> {
    const noteText = payload.note || payload.content || '';
    const { data } = await apiClient.post<any>(API_ENDPOINTS.tickets.notes(id), {
      note: noteText,
    });
    return data.data || data;
  },

  async getEvents(id: string | number, signal?: AbortSignal): Promise<TicketActivity[]> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.tickets.events(id), { signal });
    return data.data || (Array.isArray(data) ? data : []);
  },

  async getSimilar(id: string | number, signal?: AbortSignal): Promise<any[]> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.tickets.similar(id), { signal });
    return data.data || (Array.isArray(data) ? data : []);
  },

  async getAuditReport(id: string | number, signal?: AbortSignal): Promise<TicketAuditReportBundle> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.tickets.auditReport(id), { signal });
    return data.data || data;
  },

  async exportAuditReportPdf(id: string | number): Promise<Blob> {
    const { data } = await apiClient.get(API_ENDPOINTS.tickets.auditReport(id), {
      params: { export_format: 'pdf' },
      headers: { Accept: 'application/pdf, */*' },
      responseType: 'blob',
    });
    return data as Blob;
  },

  async exportAuditReportCsv(id: string | number): Promise<Blob> {
    const { data } = await apiClient.get(API_ENDPOINTS.tickets.auditReport(id), {
      params: { export_format: 'csv' },
      headers: { Accept: 'text/csv, */*' },
      responseType: 'blob',
    });
    return data as Blob;
  },

  async exportAuditReportExcel(id: string | number): Promise<Blob> {
    const { data } = await apiClient.get(API_ENDPOINTS.tickets.auditReport(id), {
      params: { export_format: 'xlsx' },
      headers: {
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, */*',
      },
      responseType: 'blob',
    });
    return data as Blob;
  },
};
