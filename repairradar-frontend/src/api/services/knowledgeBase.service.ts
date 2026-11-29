import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import { normalizeListResponse } from './machines.service';
import type { KnowledgeBasePayload } from '../types';
import type { KnowledgeBaseEntry, PaginatedResponse } from '@/types';

export const knowledgeBaseService = {
  async list(
    params?: { search?: string; category?: string; page?: number },
    signal?: AbortSignal
  ): Promise<PaginatedResponse<KnowledgeBaseEntry>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    );
    const { data } = await apiClient.get<any>(API_ENDPOINTS.knowledgeBase.list, {
      params: cleanParams,
      signal,
    });
    return normalizeListResponse(data);
  },

  async getById(id: string | number, signal?: AbortSignal): Promise<KnowledgeBaseEntry> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.knowledgeBase.detail(id), {
      signal,
    });
    return data.data || data;
  },

  async create(payload: KnowledgeBasePayload): Promise<KnowledgeBaseEntry> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.knowledgeBase.list, payload);
    return data.data || data;
  },

  async update(
    id: string | number,
    payload: Partial<KnowledgeBasePayload>
  ): Promise<KnowledgeBaseEntry> {
    const { data } = await apiClient.patch<any>(
      API_ENDPOINTS.knowledgeBase.detail(id),
      payload
    );
    return data.data || data;
  },

  async remove(id: string | number): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.knowledgeBase.detail(id));
  },
};
