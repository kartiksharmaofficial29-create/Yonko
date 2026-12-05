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

function isValidStoredToken(token: string | null): token is string {
  if (!token) return false;
  const trimmed = token.trim();
  return Boolean(trimmed && trimmed !== 'null' && trimmed !== 'undefined');
}

function isPublicAuthUrl(url: string): boolean {
  return (
    url.includes(API_ENDPOINTS.auth.login) ||
    url.includes(API_ENDPOINTS.auth.adminLogin) ||
    url.includes(API_ENDPOINTS.auth.fieldLogin) ||
    url.includes(API_ENDPOINTS.auth.adminRegisterCompany) ||
    url.includes(API_ENDPOINTS.auth.adminResumeOnboarding) ||
    url.includes(API_ENDPOINTS.auth.adminSignup) ||
    url.includes(API_ENDPOINTS.auth.register) ||
    url.includes(API_ENDPOINTS.auth.refresh) ||
    url.includes(API_ENDPOINTS.auth.adminRefresh) ||
    url.includes(API_ENDPOINTS.auth.fieldRefresh) ||
    url.includes(API_ENDPOINTS.auth.forgotPassword) ||
    url.includes(API_ENDPOINTS.auth.resetPassword) ||
    url.includes(API_ENDPOINTS.auth.googleLogin)
  );
}

export const tokenStorage = {
  getAccessToken(): string | null {
    if (isValidStoredToken(memoryAccessToken)) return memoryAccessToken;
    try {
      const stored = localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
      if (!isValidStoredToken(stored)) return null;
      memoryAccessToken = stored;
      return stored;
    } catch {
      return null;
    }
  },

  getRefreshToken(): string | null {
    try {
      const stored = localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY);
      return isValidStoredToken(stored) ? stored : null;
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
    const requestUrl = config.url ?? '';
    if (config.headers) {
      config.headers['X-RepairRadar-App'] = APP_TARGET;
      if (token && !isPublicAuthUrl(requestUrl)) {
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
      requestUrl.includes(API_ENDPOINTS.auth.adminResumeOnboarding) ||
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

const METADATA_ERROR_KEYS = new Set([
  'detail',
  'message',
  'code',
  'errors',
  'error',
  'non_field_errors',
  'success',
  'status_code',
  'timestamp',
  'details',
]);

function extractStringList(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (Array.isArray(value) && value.length > 0) {
    const joined = value
      .map((item) => extractStringList(item))
      .filter((item): item is string => Boolean(item))
      .join(' ');
    return joined || undefined;
  }
  return undefined;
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
    const rawData = error.response?.data as Record<string, unknown> | undefined;

    if (!error.response) {
      if (error.code === 'ECONNABORTED') {
        return {
          message: 'Authentication request timed out. Please verify your connection and try again.',
          isNetworkError: true,
        };
      }
      return {
        message: `Unable to reach the authentication server at ${API_BASE_URL}. Ensure the backend server is running and accessible.`,
        isNetworkError: true,
      };
    }

    const nestedError =
      rawData && typeof rawData.error === 'object' && rawData.error !== null
        ? (rawData.error as Record<string, unknown>)
        : undefined;

    const detailsPayload =
      nestedError && typeof nestedError.details === 'object' && nestedError.details !== null
        ? (nestedError.details as Record<string, unknown>)
        : undefined;

    const fieldErrors: Record<string, string> = {};
    const collectFieldErrors = (source?: Record<string, unknown>) => {
      if (!source || typeof source !== 'object') return;
      if (source.errors && typeof source.errors === 'object' && source.errors !== null) {
        Object.entries(source.errors as Record<string, unknown>).forEach(([key, value]) => {
          const text = extractStringList(value);
          if (text) fieldErrors[key] = text;
        });
      }
      Object.entries(source).forEach(([key, value]) => {
        if (METADATA_ERROR_KEYS.has(key)) return;
        const text = extractStringList(value);
        if (text) {
          fieldErrors[key] = text;
        }
      });
    };

    collectFieldErrors(rawData);
    collectFieldErrors(detailsPayload);

    const rawNestedMessage = extractStringList(nestedError?.message);
    const cleanedNestedMessage =
      rawNestedMessage && rawNestedMessage !== 'An error occurred during request processing.'
        ? rawNestedMessage
        : undefined;

    const primaryMessage =
      extractStringList(detailsPayload?.detail) ||
      extractStringList(detailsPayload?.message) ||
      extractStringList(detailsPayload?.non_field_errors) ||
      extractStringList(rawData?.detail) ||
      extractStringList(rawData?.message) ||
      extractStringList(rawData?.non_field_errors) ||
      cleanedNestedMessage ||
      Object.values(fieldErrors)[0] ||
      rawNestedMessage ||
      (status === 401
        ? 'Invalid credentials or your session has expired. Please sign in again.'
        : status === 403
        ? 'Access denied: This account does not have permission to sign in here.'
        : status === 404
        ? 'The requested resource was not found.'
        : status === 429
        ? 'Too many authentication attempts. Please wait a moment and try again.'
        : status && status >= 500
        ? 'An internal authentication server error occurred. Please try again.'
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
