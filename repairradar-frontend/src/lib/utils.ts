import { clsx, type ClassValue } from 'clsx';
import { format, isValid, parseISO } from 'date-fns';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind CSS class names conditionally without style conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

function parseDateValue(value?: string | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return isValid(value) ? value : null;
  }
  const isoParsed = parseISO(value);
  if (isValid(isoParsed)) return isoParsed;
  const fallback = new Date(value);
  return isValid(fallback) ? fallback : null;
}

/** Format an ISO timestamp or Date as a readable date and time string. */
export function formatDateTime(value?: string | Date | null): string {
  const date = parseDateValue(value);
  if (!date) return '-';
  return format(date, 'MMM d, yyyy, HH:mm');
}

/** Format an ISO timestamp or Date as a short calendar date string. */
export function formatDateShort(value?: string | Date | null): string {
  const date = parseDateValue(value);
  if (!date) return '-';
  return format(date, 'MMM d, yyyy');
}

/** Extract up to two uppercase initials from a user's display name. */
export function getInitials(name?: string | null): string {
  const trimmed = name?.trim();
  if (!trimmed) return 'U';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Return true when the user agent prefers reduced motion. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
