import { describe, expect, it } from 'vitest';
import { can, formatBdt, formatClock, formatDuration, isOpenAt, normalizeBdPhone, remainingSetup } from './index';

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
  expect(remainingSetup({ description: null, name_bn: 'x' }, 0)).toEqual(['services', 'description']);
});
