import { describe, it, expect, beforeEach } from 'vitest';
import { normalizeApiError, tokenStorage } from '@/api/client';
import { AxiosError } from 'axios';

describe('API Client & Error Normalizer', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps JWT tokens out of localStorage and purges legacy localStorage keys', () => {
    localStorage.setItem('rr_field_refresh_token', 'legacy-refresh');
    localStorage.setItem('rr_field_access_token', 'legacy-access');

    tokenStorage.setTokens('access-123', 'refresh-456');

    expect(localStorage.getItem('rr_field_access_token')).toBeNull();
    expect(localStorage.getItem('rr_field_refresh_token')).toBeNull();
    expect(sessionStorage.getItem('rr_field_access_token')).toBe('access-123');
    expect(sessionStorage.getItem('rr_field_refresh_token')).toBe('refresh-456');
    expect(tokenStorage.getAccessToken()).toBe('access-123');
    expect(tokenStorage.getRefreshToken()).toBe('refresh-456');

    tokenStorage.clear();
    expect(tokenStorage.getAccessToken()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
  });
  it('normalizes Error instances cleanly', () => {
    const err = normalizeApiError(new Error('Failed to load tickets'));
    expect(err.message).toBe('Failed to load tickets');
    expect(err.isNetworkError).toBe(false);
  });

  it('normalizes unexpected non-error objects', () => {
    const err = normalizeApiError('unknown failure string');
    expect(err.message).toBe('An unexpected operational error occurred.');
    expect(err.isNetworkError).toBe(false);
  });

  it('extracts detail from DRF response payloads', () => {
    const axiosErr = new AxiosError(
      'Request failed with status code 403',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: { detail: 'You do not have permission to perform this action.' },
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: {} as any,
      }
    );
    const normalized = normalizeApiError(axiosErr);
    expect(normalized.message).toBe('You do not have permission to perform this action.');
    expect(normalized.status).toBe(403);
    expect(normalized.isNetworkError).toBe(false);
  });

  it('extracts field validation error arrays from DRF', () => {
    const axiosErr = new AxiosError(
      'Validation error',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: {
          raw_text: ['This field is required.'],
          machine: ['Invalid machine pk.'],
        },
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      }
    );
    const normalized = normalizeApiError(axiosErr);
    expect(normalized.message).toContain('This field is required.');
    expect(normalized.fieldErrors).toBeDefined();
    expect(normalized.fieldErrors?.raw_text).toBe('This field is required.');
    expect(normalized.fieldErrors?.machine).toBe('Invalid machine pk.');
    expect(normalized.status).toBe(400);
  });

  it('unwraps nested RepairRadar backend error.message and error.details payloads', () => {
    const axiosErr = new AxiosError(
      'Request failed with status code 400',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: {
          success: false,
          error: {
            code: 'validation_error',
            status_code: 400,
            message: 'Invalid email or password.',
            details: {
              non_field_errors: ['Invalid email or password.'],
            },
          },
        },
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      }
    );
    const normalized = normalizeApiError(axiosErr);
    expect(normalized.message).toBe('Invalid email or password.');
    expect(normalized.status).toBe(400);
  });

  it('extracts field errors from nested backend details even when wrapper message is generic', () => {
    const axiosErr = new AxiosError(
      'Request failed with status code 400',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: {
          success: false,
          error: {
            code: 'validation_error',
            status_code: 400,
            message: 'An error occurred during request processing.',
            details: {
              email: ['An account with this email already exists.'],
              password: ['This password is too common.'],
            },
          },
        },
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      }
    );
    const normalized = normalizeApiError(axiosErr);
    expect(normalized.message).toBe('An account with this email already exists.');
    expect(normalized.fieldErrors?.email).toBe('An account with this email already exists.');
    expect(normalized.fieldErrors?.password).toBe('This password is too common.');
  });

  it('preserves 403 app-scope rejection detail from nested error envelope', () => {
    const axiosErr = new AxiosError(
      'Forbidden',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: {
          success: false,
          error: {
            code: 'permission_denied',
            status_code: 403,
            message: 'Admin credentials cannot sign in to the Field App. Please use the Admin App URL.',
            details: {
              detail: 'Admin credentials cannot sign in to the Field App. Please use the Admin App URL.',
            },
          },
        },
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: {} as any,
      }
    );
    const normalized = normalizeApiError(axiosErr);
    expect(normalized.message).toBe(
      'Admin credentials cannot sign in to the Field App. Please use the Admin App URL.'
    );
    expect(normalized.status).toBe(403);
  });
});
