import { COMPETITION_TIMEZONE } from './constants.js';

/**
 * Format integer cents as currency. Whole-dollar amounts omit `.00` for clean TV legibility.
 * Negative values format as `-$12,500`.
 */
export function formatCurrency(cents: number, opts?: { showSign?: boolean; compact?: boolean }): string {
  const sign = cents < 0 ? '-' : opts?.showSign && cents > 0 ? '+' : '';
  const absCents = Math.abs(Math.round(cents));
  const dollars = absCents / 100;

  if (opts?.compact) {
    if (dollars >= 1_000_000) {
      const m = dollars / 1_000_000;
      const formatted = Number.isInteger(m) ? m.toString() : m.toFixed(2).replace(/\.?0+$/, '');
      return `${sign}$${formatted}M`;
    }
    if (dollars >= 1_000) {
      const k = dollars / 1_000;
      const formatted = Number.isInteger(k) ? k.toString() : k.toFixed(1).replace(/\.0$/, '');
      return `${sign}$${formatted}K`;
    }
  }

  const hasCents = absCents % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(dollars);

  return `${sign}$${formatted}`;
}

/**
 * Parse user dollar input (e.g. "32500", "$32,500", "32500.50") into integer cents.
 * Returns null if invalid or empty.
 */
export function parseDollarInputToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, '').trim();
  if (cleaned === '') return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [wholeStr, fracStr = ''] = unsigned.split('.');
  const whole = Number.parseInt(wholeStr, 10);
  const frac = Number.parseInt(fracStr.padEnd(2, '0'), 10);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) return null;
  const cents = whole * 100 + frac;
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

/**
 * Current YYYY-MM-DD in America/Chicago.
 */
export function getChicagoDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: COMPETITION_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '12';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Format YYYY-MM-DD cleanly without timezone drift (e.g., "Tuesday, Dec 8" or "Dec 8, 2026").
 */
export function formatSellingDate(
  isoDate: string,
  style: 'weekday_short' | 'short' | 'full' = 'weekday_short',
): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  // Construct noon UTC so formatting in America/Chicago never shifts date
  const date = new Date(Date.UTC(y, m - 1, d, 18, 0, 0));
  if (style === 'weekday_short') {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: COMPETITION_TIMEZONE,
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(date);
  }
  if (style === 'full') {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: COMPETITION_TIMEZONE,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-US', {
    timeZone: COMPETITION_TIMEZONE,
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatChicagoTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: COMPETITION_TIMEZONE,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatChicagoTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: COMPETITION_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}
