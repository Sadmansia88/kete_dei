import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, Phone } from 'lucide-react';
import { addDays, customerCanChange, directionsUrl, formatBdPhone, formatBdt, formatDay, formatDuration, formatNumber, formatTime, isActiveBooking, localName } from '@ketedei/business-logic';
import { BookingBadge } from '@/components/booking-badge';
import { LiveRefresh } from '@/components/live/live-refresh';
import { PushControl } from '@/components/live/push-control';
import { getI18n } from '@/lib/i18n';
import { availableSlots, getMyBooking } from '@/services/bookings';
import { businessDate } from '@/services/salons';
import { paidPayment, paidText } from '@/components/paid-line';
import { BookingActions } from './actions';
import { ComplaintButton, ReviewForm } from './feedback';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('nav.bookings') });
type Props = { params: Promise<{ bookingId: string }>; searchParams: Promise<{ move?: string }> };

export default async function BookingPage({ params, searchParams }: Props) {
  const [{ t, locale }, { booking: b, ticket, review, complaints, db }, query] = await Promise.all([getI18n(), getMyBooking((await params).bookingId), searchParams]);
  const changeable = customerCanChange({ status: b.status, starts_at: b.slot?.starts_at ?? null }, new Date());
  const called = b.status === 'confirmed' && ticket?.status === 'called';
  const waiting = b.status === 'confirmed' && ticket !== null && !called;
  const active = isActiveBooking(b.status);
  const paid = paidPayment(b.payments);
  const reviewable = b.status === 'completed' && Date.parse(b.business_date) > Date.now() - 60 * 86_400_000;

  let move = null;
  if (changeable && b.slot && b.salon && query.move) {
    const today = await businessDate(db, b.salon.id);
    const days = Array.from({ length: 31 }, (_, i) => addDays(today, i));
    const date = days.find((d) => d === query.move) ?? days[0]!;
    const { data } = await db.from('booking_items').select('service_id').eq('booking_id', b.id);
    // If a service has since been withdrawn there is nothing to offer, but cancelling still works.
    const slots = await availableSlots(db, b.salon.id, (data ?? []).map((i) => i.service_id), date, b.barber_id ?? undefined).catch(() => []);
    move = { days, date, slots };
  }

  return (
    <div className="mx-auto grid max-w-2xl gap-10 py-12">
      {active && b.salon && <LiveRefresh salonId={b.salon.id} />}
      {called && (
        <div role="alert" className="nudge grid gap-1 overflow-hidden rounded-lg bg-gold p-6 text-on-gold">
          <p className="font-heading text-3xl font-extrabold">{t('bk.called')}</p>
          <p>{t('bk.called.body')}</p>
          <span aria-hidden className="pole pole-turning -mx-6 mt-4 -mb-6 h-3" />
        </div>
      )}
      <header className="grid gap-2">
        <BookingBadge status={b.status} t={t} />
        <h1 className="text-3xl sm:text-4xl">{b.salon ? <Link href={`/salons/${b.salon.slug}`} className="hover:underline">{localName(b.salon, locale)}</Link> : t('nav.bookings')}</h1>
        <p className="text-lg">{formatDay(b.business_date, locale)}{b.slot && <>, <strong className="tabular-nums">{formatTime(b.slot.starts_at, locale)}</strong></>}</p>
        {b.cancel_reason && <p className="text-muted">{t('bk.reason', { reason: b.cancel_reason })}</p>}
      </header>

      {ticket && (
        // The paper serial slip a salon hands out, torn edge included.
        <section aria-live="polite" className="print torn dark rounded-t-lg bg-[#171717] pb-6 text-ink">
          <div aria-hidden className="pole h-3 rounded-t-lg" />
          <div className="grid justify-items-center gap-1 px-6 pt-7 pb-6">
            <p className="text-sm text-gold-ink">{t('bk.serial')}</p>
            <p className="font-heading text-8xl leading-none font-extrabold tabular-nums">{formatNumber(ticket.serial_number, locale)}</p>
          </div>
          {waiting && (
            <>
              <dl className="grid grid-cols-3 border-t-2 border-dashed border-field px-2 py-6 text-center">
                {([['bk.now', ticket.now_serving === null ? '–' : formatNumber(ticket.now_serving, locale)], ['bk.ahead', formatNumber(ticket.ahead, locale)], ['bk.expected', formatTime(ticket.expected_at, locale)]] as const).map(([label, value]) => (
                  <div key={label} className="grid content-between gap-1 px-1"><dt className="text-sm text-muted">{t(label)}</dt><dd className="font-heading text-2xl font-bold tabular-nums sm:text-3xl"><span key={value} className="roll">{value}</span></dd></div>
                ))}
              </dl>
              {ticket.ahead <= 8 && (
                <div role="img" aria-label={`${t('bk.line')}: ${formatNumber(ticket.ahead, locale)}`} className="mb-5 flex items-center justify-center gap-2">
                  {Array.from({ length: ticket.ahead }, (_, i) => <span key={i} className="size-4 rounded-full border-2 border-ink" />)}
                  <span className="rounded-full bg-gold px-3 py-0.5 text-sm font-bold text-on-gold">{t('bk.you')}</span>
                </div>
              )}
              <p className="px-6 pb-6 text-center text-sm text-muted">{t('bk.live')}</p>
            </>
          )}
        </section>
      )}

      <section className="grid gap-3">
        {b.items.map((i, n) => <p key={n} className="font-medium">{i.service ? localName(i.service, locale) : i.service_name}</p>)}
        <p className="text-muted">
          {formatDuration(b.duration_minutes, locale)} · {formatBdt(b.total_bdt, locale)}
          {b.barber && <> · {t('bk.with', { barber: b.barber.display_name })}</>} · {t('bk.for', { name: b.customer_name })}
        </p>
        {paid && <p className="font-semibold">{paidText(paid, t, locale)}</p>}
        {b.salon && (
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <a href={`tel:${b.salon.phone}`} className="inline-flex items-center gap-1.5 underline"><Phone className="size-4" aria-hidden /> {formatBdPhone(b.salon.phone)}</a>
            {b.salon.latitude !== null && b.salon.longitude !== null
              ? <a href={directionsUrl(b.salon.latitude, b.salon.longitude)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 underline"><MapPin className="size-4" aria-hidden /> {t('salon.directions')}</a>
              : <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden /> {b.salon.address_line}, {b.salon.area}</span>}
          </div>
        )}
      </section>
      {active && <PushControl compact />}
      {changeable && <BookingActions id={b.id} canMove={b.slot !== null} move={move} />}
      {reviewable && <ReviewForm bookingId={b.id} review={review} />}
      <section className="grid justify-items-start gap-4 border-t border-line pt-6">
        {complaints.map((c) => (
          <div key={c.id} className="grid gap-1 border-l-4 border-gold pl-4">
            <h2 className="text-lg">{t('cmp.yours')}: {t(`cmp.st.${c.status}`)}</h2>
            <p className="whitespace-pre-line break-words text-muted">{c.body}</p>
            {c.resolution && <p className="whitespace-pre-line break-words"><strong>{t('cmp.answer')}:</strong> {c.resolution}</p>}
          </div>
        ))}
        {!complaints.some((c) => c.status === 'open' || c.status === 'in_progress') && <ComplaintButton bookingId={b.id} />}
      </section>
    </div>
  );
}
