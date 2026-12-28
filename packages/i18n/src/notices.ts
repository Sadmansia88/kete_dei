import { formatDay, formatNumber, formatTime, localName } from '@ketedei/business-logic';
import type { Locale } from '@ketedei/types';
import type { MessageKey, Translate } from './index';

type Data = Partial<Record<'booking_id' | 'salon_name' | 'salon_name_bn' | 'customer_name' | 'date' | 'reason' | 'starts_at' | 'expected_at', string>> & { serial?: number };
export type Notice = { kind: string; salon_id: string | null; data: unknown };

const FOR_CUSTOMERS = ['booking_confirmed', 'booking_cancelled', 'booking_moved', 'turn_near', 'turn_called', 'appointment_soon', 'complaint_answered'];
const FOR_SALONS = ['salon_approved', 'salon_rejected', 'salon_suspended', 'booking_new', 'customer_cancelled', 'customer_moved', 'review_new'];

/** The sentence and the page a notice leads to. The same words are used on screen and in push alerts. */
export function noticeText({ kind, salon_id, data }: Notice, t: Translate, locale: Locale): { text: string; href: string } | null {
  if (!FOR_CUSTOMERS.includes(kind) && !FOR_SALONS.includes(kind)) return null;
  const d = (data ?? {}) as Data;
  const time = d.expected_at ?? d.starts_at;
  const slot = d.serial !== undefined ? t('bk.serial_no', { n: formatNumber(d.serial, locale) })
    : d.starts_at && d.date ? `${formatDay(d.date, locale, 'short')}, ${formatTime(d.starts_at, locale)}` : '';
  const text = t(`nt.${kind}` as MessageKey, {
    salon: localName({ name: d.salon_name ?? '', name_bn: d.salon_name_bn }, locale),
    customer: d.customer_name ?? '', reason: d.reason ?? '', slot, time: time ? formatTime(time, locale) : '',
  });
  const href = FOR_CUSTOMERS.includes(kind) ? `/bookings/${d.booking_id}`
    : kind === 'review_new' ? `/business/${salon_id}/reviews`
    : kind.startsWith('salon_') ? `/business/${salon_id}` : `/business/${salon_id}/bookings${d.date ? `?date=${d.date}` : ''}`;
  return { text, href };
}
