export type ErrorSeverity = 'warning' | 'error' | 'fatal';

export interface ClientErrorRecord {
  referenceId: string;
  timestamp: string;
  category: string;
  code: string;
  status?: number;
  endpoint?: string;
  severity: ErrorSeverity;
  summary: string;
}

const MAX_LOG_ENTRIES = 50;
const errorRingBuffer: ClientErrorRecord[] = [];

const SENSITIVE_PARAM_PATTERN =
  /([?&](?:token|access|refresh|code|state|password|secret|key|credential)=)[^&\s]*/gi;

function sanitizeEndpoint(endpoint?: string): string | undefined {
  if (!endpoint) return undefined;
  return endpoint.replace(SENSITIVE_PARAM_PATTERN, '$1[redacted]');
}

/**
 * Generate a compact, human-readable incident reference ID (e.g. WPL-4F8A2C)
 * suitable for displaying on UI error states and correlating with client logs.
 */
export function generateErrorReferenceId(): string {
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  let randPart = '';
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(2);
    window.crypto.getRandomValues(bytes);
    randPart = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 3)
      .toUpperCase();
  } else {
    randPart = Math.floor(100 + Math.random() * 899)
      .toString(36)
      .toUpperCase()
      .slice(0, 3);
  }
  return `WPL-${timePart}${randPart}`.slice(0, 11);
}

/**
 * Record an error event using a structured enterprise telemetry format.
 * Secrets, tokens, and user-entered credentials are never stored.
 */
export function logClientError({
  referenceId,
  category,
  code,
  status,
  endpoint,
  severity = 'error',
  summary,
}: {
  referenceId?: string;
  category: string;
  code: string;
  status?: number;
  endpoint?: string;
  severity?: ErrorSeverity;
  summary: string;
}): ClientErrorRecord {
  const entry: ClientErrorRecord = {
    referenceId: referenceId || generateErrorReferenceId(),
    timestamp: new Date().toISOString(),
    category,
    code,
    status,
    endpoint: sanitizeEndpoint(endpoint),
    severity,
    summary,
  };

  errorRingBuffer.push(entry);
  if (errorRingBuffer.length > MAX_LOG_ENTRIES) {
    errorRingBuffer.shift();
  }

  if (typeof console !== 'undefined' && typeof console.error === 'function') {
    const metaEnv = (import.meta as unknown as { env?: { MODE?: string; VITEST?: boolean } }).env;
    const isTestEnv =
      Boolean(metaEnv?.VITEST) ||
      metaEnv?.MODE === 'test' ||
      (typeof globalThis !== 'undefined' &&
        Boolean((globalThis as unknown as { process?: { env?: Record<string, string> } }).process?.env?.VITEST));
    if (!isTestEnv) {
      console.error(`[WAPOL][${entry.severity.toUpperCase()}][${entry.code}]`, entry);
    }
  }

  return entry;
}

export function getRecentErrorLogs(): readonly ClientErrorRecord[] {
  return [...errorRingBuffer];
}

export function clearRecentErrorLogs(): void {
  errorRingBuffer.length = 0;
}
