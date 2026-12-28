import Link from 'next/link';
import { ChevronLeft, ChevronRight, Megaphone } from 'lucide-react';
import { addDays, can, formatBdPhone, formatBdt, formatDay, formatNumber, formatTime, localName, staffSteps } from '@ketedei/business-logic';
import { LiveRefresh } from '@/components/live/live-refresh';
import { BookingBadge } from '@/components/booking-badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { must } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { getI18n } from '@/lib/i18n';
import { listSalonDay } from '@/services/bookings';
import { businessDate, getMySalon, listSalonServices } from '@/services/salons';
import { paidPayment, paidText } from '@/components/paid-line';
import { PayButton, VoidButton } from './payment';
import { CallButton, PauseButton, StaffActions } from './actions';
import { WalkInButton } from './walk-in';

type Props = { params: Promise<{ salonId: string }>; searchParams: Promise<{ date?: string }> };

export default async function SalonBookingsPage({ params, searchParams }: Props) {
  const [{ t, locale }, { db, salon, role, user }, query] = await Promise.all([getI18n(), getMySalon((await params).salonId), searchParams]);
  const today = await businessDate(db, salon.id);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(query.date ?? '') && !Number.isNaN(Date.parse(query.date!)) ? query.date! : today;
  const desk = can(role, 'bookings.desk');
  const [bookings, barbers, paused, services, old] = await Promise.all([
    listSalonDay(db, salon.id, date),
    db.from('barbers').select('id, display_name, is_active, profile_id').eq('salon_id', salon.id).is('archived_at', null).order('display_name').then(must),
    db.from('queues').select('barber_id').eq('salon_id', salon.id).eq('business_date', today).eq('status', 'paused').then(must),
    listSalonServices(db, salon.id),
    db.from('bookings').select('business_date', { count: 'exact' }).eq('salon_id', salon.id).eq('status', 'unrecorded').order('business_date', { ascending: false }).limit(1),
  ]);
  const pausedIds = new Set(paused.map((q) => q.barber_id));
  const chairs = [
    ...barbers.filter((b) => desk || b.profile_id === user.id),
    // Someone removed since then still has their past bookings.
    ...bookings.filter((b) => !barbers.some((x) => x.id === b.barber_id)).map((b) => ({ id: b.barber_id!, display_name: b.barber?.display_name ?? '–', is_active: false, profile_id: null })),
  ].filter((b, i, all) => all.findIndex((x) => x.id === b.id) === i);
  const mine = barbers.filter((b) => b.is_active && (desk || b.profile_id === user.id));
  const soon = Date.now() + 15 * 60_000;
  const path = `/business/${salon.id}/bookings`;
  const arrow = buttonVariants({ variant: 'outline', size: 'icon' });

  return (
    <div className="grid gap-8">
      <LiveRefresh salonId={salon.id} />
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl">{t('biz.tab.bookings')}</h1>
          {mine.length > 0 && services.some((s) => s.is_active) && <WalkInButton salonId={salon.id} services={services.filter((s) => s.is_active)} barbers={mine} anyBarber={desk} />}
        </div>
        {(old.count ?? 0) > 0 && old.data?.[0] && (
          <p className="border-l-4 border-gold pl-4">{t('desk.unrecorded', { n: formatNumber(old.count!, locale) })} <Link href={`${path}?date=${old.data[0].business_date}`} className="font-semibold underline">{t('desk.unrecorded.open')}</Link></p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`${path}?date=${addDays(date, -1)}`} className={arrow} aria-label={t('day.prev')}><ChevronLeft aria-hidden /></Link>
          <p className="min-w-44 px-2 text-center font-semibold" aria-live="polite">{date === today ? `${t('day.today')}, ` : ''}{formatDay(date, locale, 'short')}</p>
          <Link href={`${path}?date=${addDays(date, 1)}`} className={arrow} aria-label={t('day.next')}><ChevronRight aria-hidden /></Link>
          {date !== today && <Link href={path} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>{t('day.today')}</Link>}
          <form className="ml-auto flex items-center gap-2">
            <input key={date} type="date" name="date" defaultValue={date} aria-label={t('day.pick')} className="h-10 rounded-md border border-field bg-surface px-3" />
            <Button type="submit" variant="outline" size="sm">{t('day.show')}</Button>
          </form>
        </div>
      </div>
      {barbers.length === 0 && <p className="text-muted">{t('brb.empty.body')}</p>}
      {chairs.map((chair) => {
        const rows = bookings.filter((b) => b.barber_id === chair.id)
          .sort((a, b) => (a.slot?.starts_at ?? '~').localeCompare(b.slot?.starts_at ?? '~') || (a.ticket?.serial_number ?? 0) - (b.ticket?.serial_number ?? 0));
        const queue = rows.filter((b) => b.ticket && b.status === 'confirmed');
        const calledNow = queue.find((b) => b.ticket?.status === 'called');
        const due = rows.find((b) => b.slot && b.status === 'confirmed' && Date.parse(b.slot.starts_at) <= soon);
        return (
          <section key={chair.id}>
            <div className="flex flex-wrap items-center gap-3 border-b-2 border-gold pb-3">
              <h2 className="mr-auto text-xl">{chair.display_name}</h2>
              {date === today && queue.length > 0 && <CallButton barberId={chair.id} chair={chair.display_name} again={calledNow !== undefined} />}
              {date === today && chair.is_active && <PauseButton barberId={chair.id} name={chair.display_name} paused={pausedIds.has(chair.id)} />}
            </div>
            {date === today && due?.slot && <p className="pt-3 text-sm font-semibold text-gold-ink">{t('desk.due', { time: formatTime(due.slot.starts_at, locale), name: due.customer_name })}</p>}
            {rows.length === 0 ? <p className="py-4 text-muted">{t('desk.empty')}</p> : (
              <ul>
                {rows.map((b) => {
                  const paid = paidPayment(b.payments);
                  const payable = desk && !paid && b.total_bdt > 0 && (b.status === 'in_service' || b.status === 'completed');
                  return (
                  <li key={b.id} className={cn('grid gap-3 border-b border-line py-4 sm:grid-cols-[6.5rem_1fr_auto] sm:items-start', b === calledNow && 'bg-gold/15 px-3')}>
                    <p className="font-heading text-xl font-bold tabular-nums">
                      {b.ticket ? <><span className="sr-only">{t('bk.serial')} </span>#{formatNumber(b.ticket.serial_number, locale)}</> : b.slot && formatTime(b.slot.starts_at, locale)}
                    </p>
                    <div className="grid min-w-0 gap-0.5">
                      <p className="font-semibold">{b.customer_name}{b.customer_phone && <> · <a className="font-normal underline tabular-nums" href={`tel:${b.customer_phone}`}>{formatBdPhone(b.customer_phone)}</a></>}</p>
                      <p className="text-sm text-muted">{b.source === 'walk_in' && <>{t('walk.source')} · </>}{b.items.map((i) => (i.service ? localName(i.service, locale) : i.service_name)).join(', ')} · {formatBdt(b.total_bdt, locale)}</p>
                      {paid && <p className="text-sm font-semibold">{paidText(paid, t, locale)}{paid.note && <span className="font-normal text-muted"> · {paid.note}</span>}</p>}
                      {desk && !paid && b.status === 'completed' && b.total_bdt > 0 && <p className="text-sm text-danger">{t('pay.due')}</p>}
                      {b.cancel_reason && <p className="text-sm text-muted">{t('bk.reason', { reason: b.cancel_reason })}</p>}
                    </div>
                    <div className="grid gap-2 sm:justify-items-end">
                      {b === calledNow ? <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold-ink"><Megaphone className="size-4" aria-hidden /> {t('bs.called')}</span> : <BookingBadge status={b.status} t={t} />}
                      <StaffActions id={b.id} name={b.customer_name} steps={staffSteps(b, desk, today)} />
                      {payable && <PayButton bookingId={b.id} name={b.customer_name} amount={b.total_bdt} />}
                      {paid && can(role, 'money.view') && (paid.method === 'cash' || paid.method === 'mobile') && <VoidButton paymentId={paid.id} name={b.customer_name} />}
                    </div>
                  </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
