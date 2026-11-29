import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import { normalizeListResponse } from './machines.service';
import type { ReviewFaultReportRequest } from '../types';
import type { FaultReport, PaginatedResponse, Ticket } from '@/types';

export const faultReportsService = {
  async list(
    params?: { search?: string; status?: string; page?: number; page_size?: number },
    signal?: AbortSignal
  ): Promise<PaginatedResponse<FaultReport>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    );
    const { data } = await apiClient.get<any>(API_ENDPOINTS.faultReports.list, {
      params: cleanParams,
      signal,
    });
    return normalizeListResponse(data);
  },

  async getById(id: string | number, signal?: AbortSignal): Promise<FaultReport> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.faultReports.detail(id), {
      signal,
    });
    const item = data.data || data;
    if (item && item.nlp_result && !item.nlp_analysis) {
      item.nlp_analysis = {
        component: item.nlp_result.extracted?.component || '',
        symptoms: item.nlp_result.extracted?.symptoms || [],
        production_impact: item.nlp_result.extracted?.production_impact || '',
        suggested_category: item.nlp_result.suggested_category || item.final_category || 'unknown',
        suggested_priority: item.nlp_result.suggested_priority || item.final_priority || 'medium',
        confidence: item.extraction_confidence ?? item.nlp_result.confidence,
        explanation: item.nlp_result.explanation,
        recommended_checklist: item.nlp_result.recommended_checklist || [],
        requires_supervisor_review: true,
      };
    }
    return item;
  },

  async create(formData: FormData): Promise<FaultReport> {
    // Backend FaultReportCreateSerializer expects: machine, raw_text, images
    const adjustedFormData = new FormData();
    for (const [key, value] of formData.entries()) {
      if (key === 'machine_id') {
        adjustedFormData.append('machine', value);
      } else if (key === 'description') {
        adjustedFormData.append('raw_text', value);
      } else if (key === 'evidence_images' || key.startsWith('evidence_image')) {
        adjustedFormData.append('images', value);
      } else {
        adjustedFormData.append(key, value);
      }
    }

    const { data } = await apiClient.post<any>(API_ENDPOINTS.faultReports.list, adjustedFormData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const item = data.data || data;
    if (item && item.nlp_result && !item.nlp_analysis) {
      item.nlp_analysis = {
        component: item.nlp_result.extracted?.component || '',
        symptoms: item.nlp_result.extracted?.symptoms || [],
        production_impact: item.nlp_result.extracted?.production_impact || '',
        suggested_category: item.nlp_result.suggested_category || item.final_category || 'unknown',
        suggested_priority: item.nlp_result.suggested_priority || item.final_priority || 'medium',
        confidence: item.extraction_confidence ?? item.nlp_result.confidence,
        explanation: item.nlp_result.explanation,
        recommended_checklist: item.nlp_result.recommended_checklist || [],
        requires_supervisor_review: true,
      };
    }
    return item;
  },

  async reviewReport(id: string | number, payload: ReviewFaultReportRequest): Promise<FaultReport> {
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.faultReports.detail(id), payload);
    return data.data || data;
  },

  async analyzeReport(id: string | number, forceGemini = false): Promise<any> {
    const { data } = await apiClient.post<any>(
      API_ENDPOINTS.faultReports.analyze(id),
      { force_gemini: forceGemini }
    );
    return data.data || data;
  },

  async convertToTicket(id: string | number): Promise<Ticket> {
    const { data } = await apiClient.post<any>(
      API_ENDPOINTS.faultReports.convertToTicket(id)
    );
    return data.data || data;
  },
};
