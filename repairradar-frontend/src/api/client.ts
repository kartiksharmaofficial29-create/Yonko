import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { APP_TARGET, IS_ADMIN_APP } from '@/config/appTarget';
import { API_ENDPOINTS } from './endpoints';
import type { ApiErrorPayload, RefreshTokenResponse } from './types';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || 'http://localhost:8000';
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

const STORAGE_PREFIX = IS_ADMIN_APP ? 'rr_admin' : 'rr_field';
const ACCESS_TOKEN_KEY = `${STORAGE_PREFIX}_access_token`;
const REFRESH_TOKEN_KEY = `${STORAGE_PREFIX}_refresh_token`;
const USER_CACHE_KEY = `${STORAGE_PREFIX}_user_profile`;

let memoryAccessToken: string | null = null;

export const tokenStorage = {
  getAccessToken(): string | null {
    if (memoryAccessToken) return memoryAccessToken;
    try {
      const stored = localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
      memoryAccessToken = stored;
      return stored;
    } catch {
      return null;
    }
  },

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  setTokens(access: string, refresh?: string): void {
    memoryAccessToken = access;
    try {
      localStorage.setItem(ACCESS_TOKEN_KEY, access);
      sessionStorage.setItem(ACCESS_TOKEN_KEY, access);
      if (refresh) {
        localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
        sessionStorage.setItem(REFRESH_TOKEN_KEY, refresh);
      }
    } catch {
      // Storage unavailable or quota exceeded
    }
  },

  getCachedUser<T>(): T | null {
    try {
      const raw = localStorage.getItem(USER_CACHE_KEY) || sessionStorage.getItem(USER_CACHE_KEY);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  setCachedUser(user: unknown): void {
    try {
      const serialized = JSON.stringify(user);
      localStorage.setItem(USER_CACHE_KEY, serialized);
      sessionStorage.setItem(USER_CACHE_KEY, serialized);
    } catch {
      // Storage unavailable
    }
  },

  clear(): void {
    memoryAccessToken = null;
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(USER_CACHE_KEY);
      sessionStorage.removeItem(ACCESS_TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      sessionStorage.removeItem(USER_CACHE_KEY);
    } catch {
      // Storage unavailable
    }
  },
};

export const AUTH_EXPIRED_EVENT = 'repairradar:auth-expired';

function notifySessionExpired() {
  tokenStorage.clear();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function processPendingQueue(error: unknown, token: string | null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error || !token) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  pendingQueue = [];
}

apiClient.interceptors.request.use(
  (config) => {
    const token = tokenStorage.getAccessToken();
    if (config.headers) {
      config.headers['X-RepairRadar-App'] = APP_TARGET;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    // Delete Content-Type for FormData payloads to allow the browser/Axios to set multipart/form-data with boundary
    if (config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? '';

    const isAuthEndpoint =
      requestUrl.includes(API_ENDPOINTS.auth.login) ||
      requestUrl.includes(API_ENDPOINTS.auth.adminLogin) ||
      requestUrl.includes(API_ENDPOINTS.auth.fieldLogin) ||
      requestUrl.includes(API_ENDPOINTS.auth.adminRegisterCompany) ||
      requestUrl.includes(API_ENDPOINTS.auth.adminSignup) ||
      requestUrl.includes(API_ENDPOINTS.auth.register) ||
      requestUrl.includes(API_ENDPOINTS.auth.refresh) ||
      requestUrl.includes(API_ENDPOINTS.auth.adminRefresh) ||
      requestUrl.includes(API_ENDPOINTS.auth.fieldRefresh) ||
      requestUrl.includes(API_ENDPOINTS.auth.googleLogin);

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
          }
          return apiClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = tokenStorage.getRefreshToken();
        if (!refreshToken) {
          throw new Error('No refresh token available.');
        }

        const refreshEndpoint = IS_ADMIN_APP
          ? API_ENDPOINTS.auth.adminRefresh
          : API_ENDPOINTS.auth.fieldRefresh;

        const response = await axios.post<RefreshTokenResponse>(
          `${API_BASE_URL}${refreshEndpoint}`,
          { refresh: refreshToken },
          {
            timeout: 15000,
            withCredentials: true,
            headers: { 'X-RepairRadar-App': APP_TARGET },
          }
        );

        const nextAccess = response.data.access;
        if (!nextAccess) {
          throw new Error('Refresh response did not contain an access token.');
        }

        tokenStorage.setTokens(nextAccess, response.data.refresh || refreshToken);
        processPendingQueue(null, nextAccess);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${nextAccess}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        processPendingQueue(refreshError, null);
        notifySessionExpired();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export interface NormalizedApiError {
  message: string;
  status?: number;
  fieldErrors?: Record<string, string>;
  isNetworkError: boolean;
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (axios.isCancel(error)) {
    return {
      message: 'Request was cancelled.',
      isNetworkError: false,
    };
  }

  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const status = error.response?.status;
    const data = error.response?.data;

    if (!error.response) {
      return {
        message: `Unable to connect to the RepairRadar API server at ${API_BASE_URL}. Verify the backend service is running and CORS allows this origin.`,
        isNetworkError: true,
      };
    }

    const fieldErrors: Record<string, string> = {};
    if (data && typeof data === 'object') {
      if (data.errors && typeof data.errors === 'object') {
        Object.entries(data.errors).forEach(([key, value]) => {
          fieldErrors[key] = Array.isArray(value) ? value.join(' ') : String(value);
        });
      }
      // Extract standard DRF field errors { email: ["..."], raw_text: ["..."] }
      Object.entries(data as Record<string, unknown>).forEach(([key, value]) => {
        if (['detail', 'message', 'code', 'errors', 'non_field_errors', 'success'].includes(key)) {
          return;
        }
        if (Array.isArray(value) && value.length > 0) {
          fieldErrors[key] = value.map(String).join(' ');
        } else if (typeof value === 'string' && value.trim()) {
          fieldErrors[key] = value;
        }
      });
    }

    const primaryMessage =
      data?.detail ||
      data?.message ||
      (Array.isArray(data?.non_field_errors) ? data.non_field_errors.join(' ') : undefined) ||
      Object.values(fieldErrors)[0] ||
      (status === 401
        ? 'Your session has expired or authentication credentials were not provided. Please log in.'
        : status === 403
        ? 'Access forbidden: You do not have permission to perform this operational action.'
        : status === 404
        ? 'The requested industrial resource or record was not found.'
        : status && status >= 500
        ? 'An internal server error occurred in the RepairRadar backend. Please try again.'
        : 'Request could not be processed.');

    return {
      message: primaryMessage,
      status,
      fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
      isNetworkError: false,
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      isNetworkError: false,
    };
  }

  return {
    message: 'An unexpected operational error occurred.',
    isNetworkError: false,
  };
}
