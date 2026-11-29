import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import { normalizeListResponse } from './machines.service';
import type {
  ActivityLog,
  ActivityLogParams,
  AnalyticsOverview,
  DashboardSummary,
  NLPPerformanceData,
  PaginatedResponse,
} from '@/types';

export const dashboardService = {
  async getOverview(signal?: AbortSignal): Promise<DashboardSummary> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.dashboard.summary, {
      signal,
    });
    return data.data || data;
  },
};

export const analyticsService = {
  async getOverview(days = 30, signal?: AbortSignal): Promise<AnalyticsOverview> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.analytics.overview, {
      params: { days },
      signal,
    });
    return data.data || data;
  },

  async getNlpPerformance(signal?: AbortSignal): Promise<NLPPerformanceData> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.analytics.nlpPerformance, {
      signal,
    });
    return data.data || data;
  },

  async exportCsv(): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(API_ENDPOINTS.analytics.export, {
      params: { format: 'csv' },
      responseType: 'blob',
    });
    return data;
  },

  async getSupervisorActivity(
    params?: ActivityLogParams,
    signal?: AbortSignal
  ): Promise<PaginatedResponse<ActivityLog>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    );
    const { data } = await apiClient.get<any>(API_ENDPOINTS.analytics.supervisorActivity, {
      params: cleanParams,
      signal,
    });
    return normalizeListResponse(data);
  },
};
