import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import type { OrganizationUpdateRequest } from '../types';
import type { Organization } from '@/types';

export const organizationService = {
  async getActive(signal?: AbortSignal): Promise<Organization> {
    const { data } = await apiClient.get<{ data: Organization }>(
      API_ENDPOINTS.organizations.active,
      { signal }
    );
    return data.data;
  },

  async updateActive(payload: OrganizationUpdateRequest): Promise<Organization> {
    const { data } = await apiClient.patch<{ data: Organization }>(
      API_ENDPOINTS.organizations.active,
      payload
    );
    return data.data;
  },
};
