import type { Locale } from '@ketedei/types';

const tag = (locale: Locale) => (locale === 'bn' ? 'bn-BD' : 'en-IN'); // en-IN gives lakh grouping: 1,25,000

export const formatNumber = (n: number, locale: Locale) => new Intl.NumberFormat(tag(locale)).format(n);

export const formatBdt = (amount: number, locale: Locale) =>
  `৳${new Intl.NumberFormat(tag(locale), {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;

export function formatDuration(minutes: number, locale: Locale): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const [hour, min] = locale === 'bn' ? ['ঘণ্টা', 'মিনিট'] : ['hr', 'min'];
  return [h ? `${formatNumber(h, locale)} ${hour}` : '', m || !h ? `${formatNumber(m, locale)} ${min}` : '']
    .filter(Boolean)
    .join(' ');
}

/** Formats a database time ("21:00:00") as a wall-clock time. */
export function formatClock(time: string, locale: Locale): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' })
    .format(new Date(Date.UTC(2000, 0, 1, h, m)));
}

export const formatDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' })
    .format(new Date(iso));

/** A moment as Dhaka wall-clock time: "3:30 PM". */
export const formatTime = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' }).format(new Date(iso));

/** A calendar date ("2026-12-28"), which has no time zone of its own. */
export const formatDay = (date: string, locale: Locale, style: 'long' | 'short' = 'long') =>
  new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    weekday: style === 'long' ? 'long' : 'short', day: 'numeric', month: style === 'long' ? 'long' : 'short', timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

export const formatDistance = (km: number, locale: Locale) =>
  km < 1 ? `${formatNumber(Math.max(100, Math.round(km * 10) * 100), locale)} ${locale === 'bn' ? 'মিটার' : 'm'}`
         : `${formatNumber(Math.round(km * 10) / 10, locale)} ${locale === 'bn' ? 'কিমি' : 'km'}`;

/** Picks the Bangla name when the reader uses Bangla and one exists. */
export const localName = (item: { name: string; name_bn?: string | null }, locale: Locale) =>
  locale === 'bn' && item.name_bn ? item.name_bn : item.name;
