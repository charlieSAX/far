import type { Currency } from './types';
import { CURRENCY_SYMBOLS } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** British format: 30 Jun 2026 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function formatDateTime(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  if (isNaN(d.getTime())) return isoDateTime;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function monthNames(months: number[] | undefined): string {
  if (!months || months.length === 0) return '';
  return months.map((m) => MONTHS_FULL[m - 1] ?? String(m)).join(', ');
}

export function formatAmount(n: number, currency: Currency): string {
  const sym = CURRENCY_SYMBOLS[currency];
  if (n >= 1000 && n % 1000 === 0) return `${sym}${(n / 1000).toLocaleString('en-GB')}k`;
  return `${sym}${n.toLocaleString('en-GB')}`;
}

export function formatRange(min: number | undefined, max: number | undefined, currency: Currency): string {
  if (min !== undefined && max !== undefined) {
    return min === max ? formatAmount(min, currency) : `${formatAmount(min, currency)}–${formatAmount(max, currency)}`;
  }
  if (max !== undefined) return `up to ${formatAmount(max, currency)}`;
  if (min !== undefined) return `from ${formatAmount(min, currency)}`;
  return '—';
}

/** Relative day phrasing for the radar. */
export function relativeDays(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  if (days < 0) return `${-days} days ago`;
  if (days < 28) return `in ${days} days`;
  const weeks = Math.round(days / 7);
  if (days < 84) return `in ${weeks} wks`;
  return `in ${Math.round(days / 30.44)} mths`;
}

export function isStale(updatedAt: string, now: number, months = 6): boolean {
  const d = new Date(updatedAt).getTime();
  if (isNaN(d)) return true;
  return now - d > months * 30.44 * 86_400_000;
}
