import { expect, it } from 'vitest';
import { fieldErrors, hoursSchema, registerSalonSchema, reviewSalonSchema, serviceSchema, signUpSchema } from './index';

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
  expect(hoursSchema.safeParse({ hours: [d(0, '09:00'), ...week.slice(1)] }).success).toBe(false);
});
it('needs a reason to reject', () => {
  expect(reviewSalonSchema.safeParse({ decision: 'rejected' }).success).toBe(false);
  expect(reviewSalonSchema.safeParse({ decision: 'approved' }).success).toBe(true);
});
