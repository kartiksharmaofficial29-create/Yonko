import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import { normalizeListResponse } from './machines.service';
import type {
  ActivityLog,
  ActivityLogParams,
  AnalyticsOverview,
  DashboardSummary,
  NLPPerformanceData,
  NotificationListResponse,
  OperationsReportBundle,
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

  async exportCsv(days = 30): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(API_ENDPOINTS.analytics.export, {
      params: { export_format: 'csv', days },
      headers: { Accept: 'text/csv, */*' },
      responseType: 'blob',
    });
    return data;
  },

  async exportPdf(days = 30): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(API_ENDPOINTS.analytics.export, {
      params: { export_format: 'pdf', days },
      headers: { Accept: 'application/pdf, */*' },
      responseType: 'blob',
    });
    return data;
  },

  async exportExcel(days = 30): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(API_ENDPOINTS.analytics.export, {
      params: { export_format: 'xlsx', days },
      headers: {
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, */*',
      },
      responseType: 'blob',
    });
    return data;
  },

  async getReportBundle(days = 30): Promise<OperationsReportBundle> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.analytics.export, {
      params: { export_format: 'json', days },
    });
    return data.data || data;
  },

  async getNotifications(
    params?: { status?: 'all' | 'unread' },
    signal?: AbortSignal
  ): Promise<NotificationListResponse> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.analytics.notifications, {
      params,
      signal,
    });
    return {
      unread_count: data.unread_count ?? 0,
      results: Array.isArray(data.results) ? data.results : [],
    };
  },

  async markNotificationsRead(payload: {
    notification_id?: number;
    mark_all?: boolean;
  }): Promise<{ unread_count: number }> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.analytics.notificationsRead, payload);
    return { unread_count: data.unread_count ?? 0 };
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

  async exportSupervisorActivity(
    format: 'pdf' | 'csv',
    params?: Omit<ActivityLogParams, 'page' | 'page_size'>
  ): Promise<Blob> {
    const cleanParams = Object.fromEntries(
      Object.entries({ ...(params ?? {}), export_format: format }).filter(
        ([, v]) => v !== undefined && v !== '' && v !== 'all'
      )
    );
    const { data } = await apiClient.get<Blob>(API_ENDPOINTS.analytics.supervisorActivityExport, {
      params: cleanParams,
      headers: {
        Accept: format === 'pdf' ? 'application/pdf, */*' : 'text/csv, */*',
      },
      responseType: 'blob',
    });
    return data;
  },
};
