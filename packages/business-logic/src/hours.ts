import type { BusinessHour } from '@ketedei/types';

type Day = Pick<BusinessHour, 'weekday' | 'is_closed' | 'opens_at' | 'closes_at'>;
const DAY = 24 * 60;

/** Bangladesh has no daylight saving, so Dhaka is always UTC+6. */
export function dhakaNow(now: Date): { weekday: number; minutes: number } {
  const d = new Date(now.getTime() + 6 * 60 * 60_000);
  return { weekday: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.split(':').map(Number);
  return h * 60 + m;
};

/** True when the closing time falls on the next day, as in 6 PM to 2 AM. */
export const closesNextDay = (opens: string, closes: string) => toMinutes(closes) <= toMinutes(opens);

/** The weekday whose opening hours are running now, or null. After midnight that can be yesterday's. */
export function openShift(hours: Day[], now: Date): number | null {
  const { weekday, minutes } = dhakaNow(now);
  for (const [day, minute] of [[(weekday + 6) % 7, minutes + DAY], [weekday, minutes]] as const) {
    const h = hours.find((x) => x.weekday === day);
    if (!h || h.is_closed || !h.opens_at || !h.closes_at) continue;
    const from = toMinutes(h.opens_at);
    const to = toMinutes(h.closes_at) + (closesNextDay(h.opens_at, h.closes_at) ? DAY : 0);
    if (minute >= from && minute < to) return day;
  }
  return null;
}

export const isOpenAt = (hours: Day[], now: Date) => openShift(hours, now) !== null;
