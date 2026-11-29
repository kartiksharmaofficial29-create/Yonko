import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import type { MachinePayload } from '../types';
import type { Machine, PaginatedResponse, Ticket } from '@/types';

export function normalizeListResponse<T>(data: any): PaginatedResponse<T> {
  if (Array.isArray(data)) {
    return {
      count: data.length,
      next: null,
      previous: null,
      results: data,
    };
  }
  if (data && Array.isArray(data.results)) {
    return {
      count: data.pagination?.count ?? data.count ?? data.results.length,
      next: data.pagination?.next ?? data.next ?? null,
      previous: data.pagination?.previous ?? data.previous ?? null,
      results: data.results,
    };
  }
  return {
    count: 0,
    next: null,
    previous: null,
    results: [],
  };
}

export const machinesService = {
  async list(
    params?: { search?: string; status?: string; criticality?: string; page?: number },
    signal?: AbortSignal
  ): Promise<PaginatedResponse<Machine>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    );
    const { data } = await apiClient.get<any>(API_ENDPOINTS.machines.list, {
      params: cleanParams,
      signal,
    });
    return normalizeListResponse(data);
  },

  async getById(id: string | number, signal?: AbortSignal): Promise<Machine> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.machines.detail(id), { signal });
    return data.data || data;
  },

  async getRecentTickets(id: string | number, signal?: AbortSignal): Promise<Ticket[]> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.tickets.list, {
      params: { machine: id },
      signal,
    });
    const normalized = normalizeListResponse<Ticket>(data);
    return normalized.results;
  },

  async create(payload: MachinePayload): Promise<Machine> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.machines.list, payload);
    return data.data || data;
  },

  async update(id: string | number, payload: Partial<MachinePayload>): Promise<Machine> {
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.machines.detail(id), payload);
    return data.data || data;
  },

  async remove(id: string | number): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.machines.detail(id));
  },
};
