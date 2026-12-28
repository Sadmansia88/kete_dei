import { expect, it } from 'vitest';
import { createTranslator, noticeText } from './index';
import { en } from './en';
import { bn } from './bn';

const data = { booking_id: 'b1', salon_name: 'Shapla', salon_name_bn: 'শাপলা', customer_name: 'Tanvir', date: '2026-12-28', serial: 12, expected_at: '2026-12-28T09:30:00Z' };

it('writes notices in both languages and links to the right page', () => {
  expect(noticeText({ kind: 'turn_called', salon_id: 's1', data }, createTranslator('en'), 'en')).toEqual({ text: 'It is your turn at Shapla. Serial 12', href: '/bookings/b1' });
  expect(noticeText({ kind: 'turn_near', salon_id: 's1', data }, createTranslator('bn'), 'bn')!.text).toContain('শাপলা-এ আপনার পালা কাছে। আনুমানিক ৩:৩০');
  expect(noticeText({ kind: 'booking_new', salon_id: 's1', data }, createTranslator('en'), 'en')!.href).toBe('/business/s1/bookings?date=2026-12-28');
  expect(noticeText({ kind: 'something_else', salon_id: null, data }, createTranslator('en'), 'en')).toBeNull();
});
it('uses the same placeholders in both languages', () => {
  const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
  for (const key of Object.keys(en) as (keyof typeof en)[]) expect(holes(bn[key]), key).toEqual(holes(en[key]));
});
