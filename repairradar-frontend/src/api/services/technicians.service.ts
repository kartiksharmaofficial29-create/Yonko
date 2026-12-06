import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import { normalizeListResponse } from './machines.service';
import type { TechnicianPayload } from '../types';
import type { PaginatedResponse, Skill, Technician, TechnicianAvailability } from '@/types';

export interface MyAvailabilityState {
  technician_id: number;
  name: string;
  employee_code?: string | null;
  availability: TechnicianAvailability;
  status_note?: string;
  status_updated_at?: string | null;
  active_tickets_count?: number;
}

export const techniciansService = {
  async list(
    params?: { search?: string; availability?: string; active?: string; page?: number; page_size?: number },
    signal?: AbortSignal
  ): Promise<PaginatedResponse<Technician>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    );
    const { data } = await apiClient.get<any>(API_ENDPOINTS.technicians.list, {
      params: cleanParams,
      signal,
    });
    return normalizeListResponse(data);
  },

  async getById(id: string | number, signal?: AbortSignal): Promise<Technician> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.technicians.detail(id), {
      signal,
    });
    return data.data || data;
  },

  async getWorkload(id: string | number, signal?: AbortSignal): Promise<any> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.technicians.workload(id), {
      signal,
    });
    return data.data || data;
  },

  async getSkills(signal?: AbortSignal): Promise<Skill[]> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.technicians.skills, { signal });
    const normalized = normalizeListResponse<Skill>(data);
    return normalized.results;
  },

  async createSkill(payload: { name: string; category?: string }): Promise<Skill> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.technicians.skills, payload);
    return data.data || data;
  },

  async deleteSkill(id: string | number): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.technicians.skillDetail(id));
  },

  async updateSkills(
    id: string | number,
    payload: { skill_ids: number[]; expertise_description?: string }
  ): Promise<Technician> {
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.technicians.updateSkills(id), payload);
    return data.data || data;
  },

  async create(payload: TechnicianPayload): Promise<Technician> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.technicians.list, payload);
    return data.data || data;
  },

  async update(id: string | number, payload: Partial<TechnicianPayload>): Promise<Technician> {
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.technicians.detail(id), payload);
    return data.data || data;
  },

  async getMyAvailability(signal?: AbortSignal): Promise<MyAvailabilityState> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.technicians.myAvailability, { signal });
    return data.data || data;
  },

  async updateMyAvailability(payload: {
    availability: TechnicianAvailability;
    status_note?: string;
  }): Promise<MyAvailabilityState> {
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.technicians.myAvailability, payload);
    return data.data || data;
  },
};
