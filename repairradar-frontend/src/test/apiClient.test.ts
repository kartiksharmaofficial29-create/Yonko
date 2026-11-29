import { describe, it, expect } from 'vitest';
import { normalizeApiError } from '@/api/client';
import { AxiosError } from 'axios';

describe('API Client & Error Normalizer', () => {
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
});
