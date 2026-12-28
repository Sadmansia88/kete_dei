import type { BusinessHour } from '@ketedei/types';

type Day = Pick<BusinessHour, 'weekday' | 'is_closed' | 'opens_at' | 'closes_at'>;

/** Bangladesh has no daylight saving, so Dhaka is always UTC+6. */
export function dhakaNow(now: Date): { weekday: number; minutes: number } {
  const d = new Date(now.getTime() + 6 * 60 * 60_000);
  return { weekday: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.split(':').map(Number);
  return h * 60 + m;
};

export function isOpenAt(hours: Day[], now: Date): boolean {
  const { weekday, minutes } = dhakaNow(now);
  const day = hours.find((h) => h.weekday === weekday);
  if (!day || day.is_closed || !day.opens_at || !day.closes_at) return false;
  return minutes >= toMinutes(day.opens_at) && minutes < toMinutes(day.closes_at);
}
