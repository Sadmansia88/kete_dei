import { expect, it } from 'vitest';
import { fieldErrors, hoursSchema, registerSalonSchema, reviewSalonSchema, barberSchema, bookingSchema, salonSearchSchema, serviceSchema, signUpSchema } from './index';

it('normalises phone and email at sign-up', () => {
  const r = signUpSchema.parse({ full_name: ' Tanvir ', email: ' T@X.COM ', phone: '01711-000001', password: 'longenough' });
  expect(r).toMatchObject({ full_name: 'Tanvir', email: 't@x.com', phone: '+8801711000001', locale: 'en' });
});
it('returns one code per field', () => {
  const r = registerSalonSchema.safeParse({ name: 'A', phone: '123' });
  expect(r.success).toBe(false);
  expect(fieldErrors(r.error!)).toMatchObject({ name: 'too_short', phone: 'phone', district_id: 'required', audience: 'required' });
});
it('reads Bangla digits in prices and refuses blanks', () => {
  const base = { name: 'Haircut', duration_minutes: '৩০' };
  expect(serviceSchema.parse({ ...base, price_bdt: '২৫০' })).toMatchObject({ price_bdt: 250, duration_minutes: 30 });
  expect(serviceSchema.safeParse({ ...base, price_bdt: '' }).success).toBe(false);
  expect(serviceSchema.safeParse({ ...base, price_bdt: -1 }).success).toBe(false);
});
it('requires seven valid days', () => {
  const d = (weekday: number, closes_at = '21:00') => ({ weekday, is_closed: false, opens_at: '10:00', closes_at });
  const week = [0, 1, 2, 3, 4, 5, 6].map((n) => d(n));
  expect(hoursSchema.safeParse({ hours: week }).success).toBe(true);
  expect(hoursSchema.safeParse({ hours: week.slice(1) }).success).toBe(false);
  expect(hoursSchema.safeParse({ hours: [d(0, '10:00'), ...week.slice(1)] }).success).toBe(false);
  expect(hoursSchema.safeParse({ hours: [d(0, '02:00'), ...week.slice(1)] }).success).toBe(true); // closes after midnight
});
it('needs a reason to reject', () => {
  expect(reviewSalonSchema.safeParse({ decision: 'rejected' }).success).toBe(false);
  expect(reviewSalonSchema.safeParse({ decision: 'approved' }).success).toBe(true);
});
it('checks shifts and breaks across midnight', () => {
  const check = (starts_at: string, ends_at: string, break_start: string | null, break_end: string | null) =>
    barberSchema.safeParse({ display_name: 'Rahim', bio: '', profile_id: null, service_ids: [], shifts: [{ weekday: 1, starts_at, ends_at, break_start, break_end }] }).success;
  expect(check('20:00', '03:00', '00:00', '00:30')).toBe(true);
  expect(check('10:00', '18:00', '19:00', '20:00')).toBe(false);
  expect(check('10:00', '18:00', '13:00', null)).toBe(false);
  expect(check('10:00', '10:00', null, null)).toBe(false);
});
it('an appointment needs a time, a serial does not', () => {
  const id = '6f1f7a52-3c1e-4c55-9d0e-0d5b6f1c2a11';
  const base = { key: id, salon_id: id, service_ids: [id] };
  expect(bookingSchema.safeParse({ ...base, mode: 'live_serial' }).success).toBe(true);
  expect(bookingSchema.safeParse({ ...base, mode: 'appointment' }).success).toBe(false);
  expect(bookingSchema.safeParse({ ...base, mode: 'live_serial', service_ids: [id, id] }).success).toBe(false);
});
it('ignores bad search values', () => {
  expect(salonSearchSchema.parse({ q: ' cut ', district: 'x', audience: 'dogs', offset: '-4' })).toEqual({ q: 'cut', offset: 0 });
});
