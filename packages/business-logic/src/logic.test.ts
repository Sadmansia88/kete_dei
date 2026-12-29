import { describe, expect, it } from 'vitest';
import { byCategory, can, COMMON_SERVICES, SERVICE_CATEGORIES, changePercent, csvCell, describeDevice, niceCeiling, reportRange, formatBdt, formatClock, formatDuration, isOpenAt, normalizeBdPhone, remainingSetup, addDays, customerCanChange, formatDistance, openShift, staffSteps } from './index';

describe('normalizeBdPhone', () => {
  it.each(['01711000001', '+8801711000001', '8801711000001', '01711-000 001', '০১৭১১০০০০০১', '1711000001', '008801711000001'])(
    'accepts %s', (v) => expect(normalizeBdPhone(v)).toBe('+8801711000001'));
  it.each(['', '01211000001', '0171100000', '017110000011', '+911711000001', 'abc'])(
    'rejects "%s"', (v) => expect(normalizeBdPhone(v)).toBeNull());
});

describe('formatting', () => {
  it('uses lakh grouping and Bangla digits', () => {
    expect(formatBdt(125000, 'en')).toBe('৳1,25,000');
    expect(formatBdt(250, 'bn')).toBe('৳২৫০');
    expect(formatBdt(99.5, 'en')).toBe('৳99.50');
  });
  it('formats durations and times', () => {
    expect(formatDuration(75, 'en')).toBe('1 hr 15 min');
    expect(formatDuration(60, 'en')).toBe('1 hr');
    expect(formatDuration(30, 'bn')).toBe('৩০ মিনিট');
    expect(formatClock('21:00:00', 'en')).toMatch(/^9:00\sPM$/);
  });
});

describe('isOpenAt uses Dhaka time', () => {
  const hours = [{ weekday: 1, is_closed: false, opens_at: '10:00:00', closes_at: '21:00:00' }];
  it('opens at 10:00 and closes at 21:00 on Monday', () => {
    expect(isOpenAt(hours, new Date('2026-12-28T03:59:00Z'))).toBe(false);
    expect(isOpenAt(hours, new Date('2026-12-28T04:00:00Z'))).toBe(true);
    expect(isOpenAt(hours, new Date('2026-12-28T15:00:00Z'))).toBe(false);
  });
  it('rolls the weekday over at Dhaka midnight, not UTC midnight', () => {
    const early = [{ weekday: 1, is_closed: false, opens_at: '00:00:00', closes_at: '02:00:00' }];
    expect(isOpenAt(early, new Date('2026-12-27T18:30:00Z'))).toBe(true);
  });
});

it('permissions and setup steps', () => {
  expect(can('manager', 'services.edit')).toBe(true);
  expect(can('manager', 'team.edit')).toBe(false);
  expect(can('barber', 'services.edit')).toBe(false);
  expect(remainingSetup({ description: null, name_bn: 'x', cover_path: 'x', latitude: 23 }, 0, 1)).toEqual(['services', 'description']);
});

describe('hours past midnight', () => {
  // Monday 28 December 2026, 6 PM to 2 AM. Dhaka 01:00 on Tuesday is 19:00 UTC on Monday.
  const hours = [{ weekday: 1, is_closed: false, opens_at: '18:00:00', closes_at: '02:00:00' }];
  it('stays open into the next day on the shift that started it', () => {
    expect(openShift(hours, new Date('2026-12-28T11:59:00Z'))).toBeNull();
    expect(openShift(hours, new Date('2026-12-28T12:00:00Z'))).toBe(1);
    expect(openShift(hours, new Date('2026-12-28T19:00:00Z'))).toBe(1);
    expect(openShift(hours, new Date('2026-12-28T20:00:00Z'))).toBeNull();
    expect(openShift(hours, new Date('2026-12-27T19:00:00Z'))).toBeNull(); // early Monday belongs to Sunday
  });
});

it('booking steps and dates', () => {
  const today = '2026-12-28';
  expect(staffSteps({ status: 'confirmed', business_date: today, mode: 'live_serial' }, true, today)).toEqual(['in_service', 'no_show', 'cancelled']);
  expect(staffSteps({ status: 'confirmed', business_date: '2026-12-29', mode: 'live_serial' }, false, today)).toEqual([]);
  expect(staffSteps({ status: 'pending', business_date: today, mode: 'live_serial' }, false, today)).toEqual([]);
  expect(staffSteps({ status: 'no_show', business_date: today, mode: 'live_serial' }, true, today)).toEqual(['returned']);
  expect(staffSteps({ status: 'no_show', business_date: today, mode: 'appointment' }, true, today)).toEqual([]);
  expect(staffSteps({ status: 'unrecorded', business_date: '2026-12-27', mode: 'appointment' }, false, today)).toEqual(['completed', 'no_show']);
  expect(customerCanChange({ status: 'confirmed', starts_at: '2026-12-28T10:00:00Z' }, new Date('2026-12-28T10:00:00Z'))).toBe(false);
  expect(customerCanChange({ status: 'confirmed', starts_at: null }, new Date())).toBe(true);
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(formatDistance(0.42, 'en')).toBe('400 m');
  expect(formatDistance(12.34, 'bn')).toBe('১২.৩ কিমি');
});

it('names a device plainly', () => {
  expect(describeDevice('Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')).toBe('Chrome · Android');
  expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')).toBe('Safari · iPhone');
  expect(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')).toBe('Edge · Windows');
  expect(describeDevice(null)).toBeNull();
  expect(describeDevice('curl/8')).toBeNull();
});

it('works out report periods, changes and chart tops', () => {
  expect(reportRange('30', '2026-12-28')).toEqual({ days: 30, from: '2026-11-29', to: '2026-12-28' });
  expect(reportRange('1', '2026-12-28')).toMatchObject({ from: '2026-12-28' });
  expect(reportRange('9999', '2026-12-28').days).toBe(7);
  expect([changePercent(150, 100), changePercent(50, 100), changePercent(5, 0)]).toEqual([50, -50, null]);
  expect([0, 3, 7, 260, 1200, 5000].map(niceCeiling)).toEqual([1, 3, 10, 500, 2000, 5000]);
});
it('writes CSV cells that cannot run as formulas', () => {
  expect(['=1+1', '+88017', 'Shapla, Dhaka', 'a "b" c', null, 250].map(csvCell)).toEqual(["'=1+1", "'+88017", '"Shapla, Dhaka"', '"a ""b"" c"', '', '250']);
});

it('groups services in display order and has a common service for every category', () => {
  const list = [{ category: 'shave' as const, n: 1 }, { category: 'haircut' as const, n: 2 }, { category: 'shave' as const, n: 3 }];
  expect(byCategory(list).map((g) => [g.category, g.services.map((s) => s.n)])).toEqual([['haircut', [2]], ['shave', [1, 3]]]);
  expect(new Set(COMMON_SERVICES.map((s) => s.category)).size).toBe(SERVICE_CATEGORIES.length - 1);
  expect(new Set(COMMON_SERVICES.map((s) => s.name)).size).toBe(COMMON_SERVICES.length);
});
