import type { UserRole } from '@/types';

export type AppTarget = 'admin' | 'field';

function detectAppTarget(): AppTarget {
  const envTarget = (import.meta.env.VITE_APP_TARGET as string | undefined)?.trim().toLowerCase();
  if (envTarget === 'admin' || envTarget === 'field') {
    return envTarget;
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const port = window.location.port;
    if (host.startsWith('admin.') || port === '5174') {
      return 'admin';
    }
    if (host.startsWith('app.') || host.startsWith('staff.') || port === '5173') {
      return 'field';
    }
  }

  return 'field';
}

export const APP_TARGET: AppTarget = detectAppTarget();
export const IS_ADMIN_APP = APP_TARGET === 'admin';
export const IS_FIELD_APP = APP_TARGET === 'field';

export const ALLOWED_ROLES_FOR_APP: readonly UserRole[] = IS_ADMIN_APP
  ? ['admin']
  : ['supervisor', 'technician'];

export function isRoleAllowedInCurrentApp(role?: UserRole | null): boolean {
  if (!role) return false;
  return ALLOWED_ROLES_FOR_APP.includes(role);
}

export function getPeerAppUrl(target: AppTarget): string {
  const envAdmin = (import.meta.env.VITE_ADMIN_APP_URL as string | undefined)?.trim();
  const envField = (import.meta.env.VITE_FIELD_APP_URL as string | undefined)?.trim();
  if (target === 'admin' && envAdmin) return envAdmin;
  if (target === 'field' && envField) return envField;

  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost')) {
      const baseHost = hostname.replace(/^(admin|app|staff)\./, '');
      return target === 'admin'
        ? `${protocol}//${baseHost}:5174`
        : `${protocol}//${baseHost}:5173`;
    }
    const bareDomain = hostname.replace(/^(admin|app|staff)\./, '');
    return target === 'admin'
      ? `${protocol}//admin.${bareDomain}`
      : `${protocol}//app.${bareDomain}`;
  }

  return target === 'admin' ? 'http://localhost:5174' : 'http://localhost:5173';
}
