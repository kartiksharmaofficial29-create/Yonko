import { IS_ADMIN_APP } from '@/config/appTarget';
import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import type {
  AdminCreateStaffRequest,
  AdminSignupRequest,
  ChangePasswordRequest,
  CompanyRegisterRequest,
  CompanyRegisterResponse,
  ForgotPasswordRequest,
  GoogleAuthRequest,
  GoogleAuthResponse,
  GoogleCompleteProfileRequest,
  LoginRequest,
  LoginResponse,
  ResetPasswordRequest,
} from '../types';
import type { Organization, User } from '@/types';

export const authService = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const endpoint = IS_ADMIN_APP
      ? API_ENDPOINTS.auth.adminLogin
      : API_ENDPOINTS.auth.fieldLogin;
    const { data } = await apiClient.post<any>(endpoint, {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    });
    const access = data.tokens?.access || data.access;
    const refresh = data.tokens?.refresh || data.refresh;
    const user: User = data.user || data.data || data;
    return { access, refresh, user };
  },

  async registerCompany(payload: CompanyRegisterRequest): Promise<CompanyRegisterResponse> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.adminRegisterCompany, {
      name: payload.name.trim(),
      industry: payload.industry?.trim() || '',
      location: payload.location?.trim() || '',
      contact_email: payload.contact_email?.trim().toLowerCase() || '',
    });
    return {
      organization: data.organization,
      company_id: data.company_id || data.organization?.company_code,
      onboarding_token: data.onboarding_token,
      message: data.message,
    };
  },

  async resumeOnboarding(payload: { name: string; company_id: string }): Promise<CompanyRegisterResponse> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.adminResumeOnboarding, {
      name: payload.name.trim(),
      company_id: payload.company_id.trim(),
    });
    return {
      organization: data.organization,
      company_id: data.company_id || data.organization?.company_code,
      onboarding_token: data.onboarding_token,
      message: data.message,
    };
  },

  async adminSignup(
    payload: AdminSignupRequest
  ): Promise<{ user: User; organization: Organization; requires_login: boolean; message?: string }> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.adminSignup, {
      onboarding_token: payload.onboarding_token,
      full_name: payload.full_name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone_number: payload.phone_number?.trim() || '',
      password: payload.password,
      password_confirm: payload.password_confirm,
    });
    return {
      user: data.user,
      organization: data.organization,
      requires_login: Boolean(data.requires_login ?? true),
      message: data.message,
    };
  },

  async googleLogin(payload: GoogleAuthRequest): Promise<GoogleAuthResponse> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.googleLogin, {
      id_token: payload.credential || payload.id_token,
      code: payload.code,
      redirect_uri: payload.redirect_uri,
      mode: payload.mode || 'login',
      onboarding_token: payload.onboarding_token,
    });
    if (data.requires_name_completion) {
      return {
        requires_name_completion: true,
        google_signup_token: data.google_signup_token,
        email: data.email,
        organization: data.organization,
      };
    }
    const access = data.tokens?.access || data.access;
    const refresh = data.tokens?.refresh || data.refresh;
    const user: User = data.user || data.data || data;
    return {
      requires_name_completion: false,
      access,
      refresh,
      user,
      organization: data.organization,
    };
  },

  async completeGoogleProfile(payload: GoogleCompleteProfileRequest): Promise<LoginResponse> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.googleCompleteProfile, {
      google_signup_token: payload.google_signup_token,
      full_name: payload.full_name.trim(),
      phone_number: payload.phone_number?.trim() || '',
    });
    const access = data.tokens?.access || data.access;
    const refresh = data.tokens?.refresh || data.refresh;
    const user: User = data.user || data.data || data;
    return { access, refresh, user };
  },

  async logout(refreshToken?: string | null): Promise<void> {
    const endpoint = IS_ADMIN_APP
      ? API_ENDPOINTS.auth.adminLogout
      : API_ENDPOINTS.auth.fieldLogout;
    try {
      await apiClient.post(
        endpoint,
        refreshToken ? { refresh: refreshToken } : {}
      );
    } catch {
      // Ignore network or backend errors on logout
    }
  },

  async getMe(signal?: AbortSignal): Promise<User> {
    const { data } = await apiClient.get<any>(API_ENDPOINTS.auth.me, { signal });
    return data.data || data;
  },

  async updateProfile(payload: { full_name?: string; phone_number?: string }): Promise<User> {
    const { data } = await apiClient.patch<any>(API_ENDPOINTS.auth.me, payload);
    return data.data || data;
  },

  async changePassword(payload: ChangePasswordRequest): Promise<{ message?: string }> {
    const requestData = {
      old_password: payload.old_password || payload.current_password,
      new_password: payload.new_password,
      new_password_confirm: payload.new_password_confirm || payload.confirm_password,
    };
    const { data } = await apiClient.post<{ message?: string }>(
      API_ENDPOINTS.auth.changePassword,
      requestData
    );
    return data;
  },

  async forgotPassword(payload: ForgotPasswordRequest): Promise<{ message?: string }> {
    const { data } = await apiClient.post<{ message?: string }>(
      API_ENDPOINTS.auth.forgotPassword,
      { email: payload.email.trim().toLowerCase() }
    );
    return data;
  },

  async resetPassword(payload: ResetPasswordRequest): Promise<{ message?: string }> {
    const requestData = {
      uid: payload.uid,
      token: payload.token,
      new_password: payload.new_password,
      new_password_confirm: payload.new_password_confirm || payload.confirm_password,
    };
    const { data } = await apiClient.post<{ message?: string }>(
      API_ENDPOINTS.auth.resetPassword,
      requestData
    );
    return data;
  },

  async listStaff(params?: { role?: string; search?: string }, signal?: AbortSignal): Promise<User[]> {
    const { data } = await apiClient.get<{ data: User[] }>(API_ENDPOINTS.auth.users, {
      params,
      signal,
    });
    return data.data || [];
  },

  async createStaff(payload: AdminCreateStaffRequest): Promise<User> {
    const { data } = await apiClient.post<{ data: User }>(API_ENDPOINTS.auth.users, {
      full_name: payload.full_name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone_number: payload.phone_number?.trim() || undefined,
      role: payload.role,
      password: payload.password,
      password_confirm: payload.password_confirm,
    });
    return data.data;
  },

  async updateStaff(
    userId: string | number,
    payload: { full_name?: string; phone_number?: string; is_active?: boolean }
  ): Promise<User> {
    const { data } = await apiClient.patch<{ data: User }>(
      API_ENDPOINTS.auth.userDetail(userId),
      payload
    );
    return data.data;
  },
};
