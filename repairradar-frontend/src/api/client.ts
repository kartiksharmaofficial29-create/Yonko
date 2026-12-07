import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { APP_TARGET, IS_ADMIN_APP } from '@/config/appTarget';
import { logClientError } from '@/lib/errorLogger';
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
      const stored = sessionStorage.getItem(ACCESS_TOKEN_KEY);
      if (!isValidStoredToken(stored)) return null;
      memoryAccessToken = stored;
      return stored;
    } catch {
      return null;
    }
  },

  getRefreshToken(): string | null {
    try {
      const stored = sessionStorage.getItem(REFRESH_TOKEN_KEY);
      return isValidStoredToken(stored) ? stored : null;
    } catch {
      return null;
    }
  },

  setTokens(access: string, refresh?: string): void {
    memoryAccessToken = access;
    try {
      // Keep session credentials scoped to sessionStorage (never persisted in localStorage across restarts)
      sessionStorage.setItem(ACCESS_TOKEN_KEY, access);
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      if (refresh) {
        sessionStorage.setItem(REFRESH_TOKEN_KEY, refresh);
        localStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    } catch {
      // Storage unavailable or quota exceeded
    }
  },

  getCachedUser<T>(): T | null {
    try {
      const raw = sessionStorage.getItem(USER_CACHE_KEY);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  setCachedUser(user: unknown): void {
    try {
      const serialized = JSON.stringify(user);
      sessionStorage.setItem(USER_CACHE_KEY, serialized);
      localStorage.removeItem(USER_CACHE_KEY);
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
  code?: string;
  errorCodeLabel?: string;
  referenceId?: string;
  title?: string;
  message: string;
  hint?: string;
  status?: number;
  fieldErrors?: Record<string, string>;
  isNetworkError: boolean;
}

const INTERNAL_LEAK_PATTERNS = [
  /traceback\s*\(most recent call last\)/i,
  /\b(?:operationalerror|integrityerror|programmingerror|attributeerror|keyerror|typeerror|valueerror|doesnotexist|validationerror)\b/i,
  /\bselect\s+.+\s+from\b/i,
  /\bpsycopg|\bsqlite3|\bdjango\.db\b/i,
  /<!doctype\s+html|<html[\s>]/i,
  /(?:[a-z]:\\|\/(?:usr|var|home|app|opt|etc)\/)[^\s]+/i,
  /^\s*request failed with status code \d+/i,
  /^\s*network error\s*$/i,
];

function getStatusDefaultCopy(status?: number): {
  codeLabel: string;
  title: string;
  message: string;
  hint?: string;
} {
  switch (status) {
    case 400:
      return {
        codeLabel: 'ERR_BAD_REQUEST',
        title: 'Invalid Request',
        message: 'Review the highlighted fields or details and submit again.',
      };
    case 401:
      return {
        codeLabel: 'ERR_AUTH_UNAUTHORIZED',
        title: 'Authentication Required',
        message: 'Invalid credentials or your session has expired. Please sign in again.',
      };
    case 403:
      return {
        codeLabel: 'ERR_AUTH_FORBIDDEN',
        title: 'Access Restricted',
        message: 'Your account does not have permission to perform this action.',
      };
    case 404:
      return {
        codeLabel: 'ERR_NOT_FOUND',
        title: 'Record Not Found',
        message: 'The requested record could not be found or is no longer available.',
      };
    case 409:
      return {
        codeLabel: 'ERR_CONFLICT',
        title: 'Conflict Detected',
        message: 'This update conflicts with existing workspace data. Refresh and try again.',
      };
    case 429:
      return {
        codeLabel: 'ERR_RATE_LIMIT',
        title: 'Too Many Requests',
        message: 'Too many requests were received in a short period. Wait a moment and try again.',
      };
    default:
      if (status && status >= 500) {
        return {
          codeLabel: `ERR_SERVER_${status}`,
          title: 'Service Temporarily Unavailable',
          message: 'We could not complete your request due to a temporary server issue.',
          hint: 'Wait a moment and try again. If this persists, share the reference ID with support.',
        };
      }
      return {
        codeLabel: status ? `ERR_HTTP_${status}` : 'ERR_REQUEST_FAILED',
        title: 'Request Could Not Be Completed',
        message: 'We could not process this request cleanly. Review your details and try again.',
      };
  }
}

function sanitizeServerMessage(rawText: string, status?: number): string {
  const cleaned = rawText.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!cleaned) {
    return getStatusDefaultCopy(status).message;
  }
  const hasInternalLeak = INTERNAL_LEAK_PATTERNS.some((pattern) => pattern.test(cleaned));
  if (hasInternalLeak || (cleaned.startsWith('{') && cleaned.endsWith('}'))) {
    return getStatusDefaultCopy(status).message;
  }
  if (status && status >= 500 && cleaned.length > 180) {
    return getStatusDefaultCopy(status).message;
  }
  return cleaned.length > 260 ? `${cleaned.slice(0, 257).trim()}...` : cleaned;
}

function humanizeErrorPayload({
  code,
  message,
  hint,
  status,
}: {
  code?: string;
  message: string;
  hint?: string;
  status?: number;
}): { title: string; message: string; hint?: string; errorCodeLabel: string } {
  const lower = message.toLowerCase();
  const statusDefaults = getStatusDefaultCopy(status);

  // Never surface raw epoch timestamps or OAuth protocol jargon to end users
  if (
    code === 'google_clock_skew' ||
    lower.includes('token used too early') ||
    /\b1\d{9}\b\s*[<>]\s*\b1\d{9}\b/.test(message)
  ) {
    return {
      errorCodeLabel: 'ERR_OAUTH_CLOCK_SKEW',
      title: 'Device Clock Sync Needed',
      message: 'We could not confirm your Google session because your device clock is slightly out of sync.',
      hint: hint || 'Enable automatic date and time in your device settings, then try signing in with Google again.',
    };
  }

  if (
    code === 'google_verification_failed' ||
    lower.includes('authorization code') ||
    lower.includes('oauth redirect uri') ||
    lower.includes('verifiable identity token') ||
    lower.includes('google token issuer')
  ) {
    return {
      errorCodeLabel: 'ERR_OAUTH_SESSION',
      title: 'Verification Session Invalid',
      message: 'Your Google sign-in attempt expired or could not be confirmed.',
      hint: hint || 'Return to sign-in and select Continue with Google again.',
    };
  }

  if (code === 'google_config_unavailable' || status === 503) {
    return {
      errorCodeLabel: 'ERR_OAUTH_UNAVAILABLE',
      title: 'Google Sign-In Unavailable',
      message: sanitizeServerMessage(message, status),
      hint: hint || 'Sign in using your work email and password, or contact your workspace administrator.',
    };
  }

  if (code === 'google_account_not_found') {
    return {
      errorCodeLabel: 'ERR_ACCOUNT_NOT_FOUND',
      title: 'Workspace Account Not Found',
      message: 'No Company Admin account is associated with this Google email address.',
      hint: hint || 'Register your company workspace first, or sign in with the Google account linked to your Admin role.',
    };
  }

  if (code === 'google_role_restricted') {
    return {
      errorCodeLabel: 'ERR_ROLE_RESTRICTED',
      title: 'Admin Account Required',
      message: sanitizeServerMessage(message, status),
      hint: hint || 'Supervisors and Technicians sign in on the Field App using email and password.',
    };
  }

  if (code === 'google_email_unverified') {
    return {
      errorCodeLabel: 'ERR_EMAIL_UNVERIFIED',
      title: 'Unverified Google Email',
      message: sanitizeServerMessage(message, status),
      hint: hint || 'Verify your email in your Google Account settings, then try again.',
    };
  }

  if (
    code === 'authentication_failed' ||
    code === 'invalid_credentials' ||
    code === 'token_not_valid' ||
    lower.includes('no active account found') ||
    lower.includes('given token not valid')
  ) {
    return {
      errorCodeLabel: 'ERR_AUTH_INVALID',
      title: 'Sign-In Could Not Be Verified',
      message: sanitizeServerMessage(message, status),
      hint: hint || 'Verify your email and password or restart sign-in.',
    };
  }

  return {
    errorCodeLabel: code ? `ERR_${code.toUpperCase()}` : statusDefaults.codeLabel,
    title: statusDefaults.title,
    message: sanitizeServerMessage(message, status),
    hint,
  };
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
      errorCodeLabel: 'ERR_CANCELLED',
      title: 'Request Cancelled',
      message: 'Request was cancelled.',
      isNetworkError: false,
    };
  }

  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const status = error.response?.status;
    const rawData = error.response?.data as Record<string, unknown> | undefined;
    const endpoint = error.config?.url;

    if (!error.response) {
      if (error.code === 'ECONNABORTED') {
        const logged = logClientError({
          category: 'network',
          code: 'ERR_NET_TIMEOUT',
          endpoint,
          severity: 'error',
          summary: 'Request timed out waiting for API response.',
        });
        return {
          code: 'network_timeout',
          errorCodeLabel: logged.code,
          referenceId: logged.referenceId,
          title: 'Request Timed Out',
          message: 'Authentication request timed out. Please verify your connection and try again.',
          hint: 'Check your network connection and retry in a few moments.',
          isNetworkError: true,
        };
      }
      const logged = logClientError({
        category: 'network',
        code: 'ERR_NET_UNREACHABLE',
        endpoint,
        severity: 'error',
        summary: 'API server unreachable from client.',
      });
      return {
        code: 'network_unreachable',
        errorCodeLabel: logged.code,
        referenceId: logged.referenceId,
        title: 'Connection Unavailable',
        message: 'Unable to reach the operations server. Ensure the backend service is running and accessible.',
        hint: 'Verify your internet connection or service availability and retry.',
        isNetworkError: true,
      };
    }

    const nestedError =
      rawData && typeof rawData.error === 'object' && rawData.error !== null
        ? (rawData.error as Record<string, unknown>)
        : undefined;

    const rawCode = extractStringList(nestedError?.code) || extractStringList(rawData?.code);
    const rawHint = extractStringList(nestedError?.hint) || extractStringList(rawData?.hint);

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
          if (text) fieldErrors[key] = sanitizeServerMessage(text, status);
        });
      }
      Object.entries(source).forEach(([key, value]) => {
        if (METADATA_ERROR_KEYS.has(key)) return;
        const text = extractStringList(value);
        if (text) {
          fieldErrors[key] = sanitizeServerMessage(text, status);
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
        ? 'We could not complete your request due to a temporary server issue.'
        : 'Request could not be processed.');

    const humanized = humanizeErrorPayload({
      code: rawCode,
      message: primaryMessage,
      hint: rawHint,
      status,
    });

    const logged = logClientError({
      category: status && status >= 500 ? 'server' : 'api',
      code: humanized.errorCodeLabel,
      status,
      endpoint,
      severity: status && status >= 500 ? 'error' : 'warning',
      summary: humanized.message,
    });

    return {
      code: rawCode,
      errorCodeLabel: humanized.errorCodeLabel,
      referenceId: logged.referenceId,
      title: humanized.title,
      message: humanized.message,
      hint: humanized.hint,
      status,
      fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
      isNetworkError: false,
    };
  }

  if (error instanceof Error) {
    const safeMsg = sanitizeServerMessage(error.message);
    const logged = logClientError({
      category: 'client',
      code: 'ERR_CLIENT_EXCEPTION',
      severity: 'error',
      summary: safeMsg,
    });
    return {
      errorCodeLabel: logged.code,
      referenceId: logged.referenceId,
      title: 'Action Could Not Complete',
      message: safeMsg,
      isNetworkError: false,
    };
  }

  const logged = logClientError({
    category: 'unknown',
    code: 'ERR_UNEXPECTED',
    severity: 'error',
    summary: 'An unexpected operational error occurred.',
  });
  return {
    errorCodeLabel: logged.code,
    referenceId: logged.referenceId,
    title: 'Unexpected Error',
    message: 'An unexpected operational error occurred.',
    isNetworkError: false,
  };
}
