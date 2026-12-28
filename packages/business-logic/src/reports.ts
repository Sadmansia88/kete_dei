import { addDays } from './bookings';

export const REPORT_DAYS = [1, 7, 30, 90] as const;

/** The last N days up to and including today. Anything else in the address bar means 7 days. */
export function reportRange(days: unknown, today: string) {
  const n = REPORT_DAYS.find((d) => String(d) === days) ?? 7;
  return { days: n, from: addDays(today, 1 - n), to: today };
}

/** Change against the period before, in whole percent. Nothing to compare with gives null, not a made-up 100%. */
export const changePercent = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/** A round number at or above the largest value, for the top of a chart: 1, 2, 2.5 or 5 times a power of ten. */
export function niceCeiling(max: number): number {
  if (max <= 0) return 1;
  const unit = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * unit >= max)! * unit;
  return max <= 4 ? Math.ceil(max) : step;
}

/** One CSV cell. A leading =, +, - or @ would run as a formula in Excel, so it is made plain text. */
export function csvCell(value: string | number | null): string {
  if (typeof value === 'number') return String(value);
  const text = (value ?? '').replace(/^[=+\-@\t\r]/, "'$&");
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
