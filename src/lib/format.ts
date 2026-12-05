import type { ContentStatus } from './types';

export function money(amount: number | string | null | undefined, currency = 'INR') {
  const n = Number(amount ?? 0);
  if (n === 0) return 'Free';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

export function amount(n: number | string | null | undefined, currency = 'INR') {
  const v = Number(n ?? 0);
  return v === 0 ? `${currency === 'INR' ? '₹' : currency + ' '}0` : money(v, currency);
}

export function dateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function date(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function time(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export const statusLabel: Record<ContentStatus, string> = {
  draft: 'Draft',
  pending_review: 'In review',
  published: 'Published',
  rejected: 'Changes needed',
  archived: 'Archived',
};

/** Parse "YYYY-MM-DD HH:MM" (local time) into an ISO string, or null. */
export function parseLocal(input: string): string | null {
  const m = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/** Format an ISO date as "YYYY-MM-DD HH:MM" in local time (inverse of parseLocal). */
export function toLocalInput(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
