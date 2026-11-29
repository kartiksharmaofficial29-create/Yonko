import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import type {
  ChangePasswordRequest,
  ForgotPasswordRequest,
  GoogleAuthRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  ResetPasswordRequest,
} from '../types';
import type { User } from '@/types';

export const authService = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.login, {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    });
    const access = data.tokens?.access || data.access;
    const refresh = data.tokens?.refresh || data.refresh;
    const user: User = data.user || data.data || data;
    return { access, refresh, user };
  },

  async register(payload: RegisterRequest): Promise<LoginResponse & { message?: string }> {
    const requestData = {
      email: payload.email.trim().toLowerCase(),
      full_name: payload.full_name.trim(),
      password: payload.password,
      password_confirm: payload.password_confirm || payload.confirm_password,
      phone_number: payload.phone_number,
      organization_name: payload.organization_name,
    };
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.register, requestData);
    const access = data.tokens?.access || data.access;
    const refresh = data.tokens?.refresh || data.refresh;
    const user: User = data.user || data.data || data;
    return { access, refresh, user, message: data.message };
  },

  async googleLogin(payload: GoogleAuthRequest): Promise<LoginResponse> {
    const { data } = await apiClient.post<any>(API_ENDPOINTS.auth.googleLogin, {
      id_token: payload.credential || payload.id_token,
      code: payload.code,
    });
    const access = data.tokens?.access || data.access;
    const refresh = data.tokens?.refresh || data.refresh;
    const user: User = data.user || data.data || data;
    return { access, refresh, user };
  },

  async logout(refreshToken?: string | null): Promise<void> {
    try {
      await apiClient.post(
        API_ENDPOINTS.auth.logout,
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
};
