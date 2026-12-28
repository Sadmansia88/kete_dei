import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDay, formatNumber, formatTime, isActiveBooking, localName } from '@ketedei/business-logic';
import type { Translate } from '@ketedei/i18n';
import type { Locale } from '@ketedei/types';
import { paidPayment, paidText } from '@/components/paid-line';
import { BookingBadge } from '@/components/booking-badge';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { getI18n } from '@/lib/i18n';
import { listMyBookings, type BookingView } from '@/services/bookings';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('nav.bookings') });

function List({ title, bookings, t, locale }: { title: string; bookings: BookingView[]; t: Translate; locale: Locale }) {
  if (bookings.length === 0) return null;
  return (
    <section>
      <h2 className="border-b border-line pb-3 text-2xl">{title}</h2>
      <ul>
        {bookings.map((b) => {
          const paid = paidPayment(b.payments);
          return (
          <li key={b.id} className="border-b border-line">
            <Link href={`/bookings/${b.id}`} className="group flex items-center gap-4 py-4">
              <span className="mr-auto grid min-w-0 gap-0.5">
                <span className="font-heading text-lg font-bold group-hover:underline">{b.salon ? localName(b.salon, locale) : t('bk.serial')}</span>
                <span className="text-sm">{formatDay(b.business_date, locale)} · {b.ticket ? t('bk.serial_no', { n: formatNumber(b.ticket.serial_number, locale) }) : b.slot && formatTime(b.slot.starts_at, locale)}</span>
                <span className="text-sm text-muted">{b.items.map((i) => (i.service ? localName(i.service, locale) : i.service_name)).join(', ')} · {t('bk.for', { name: b.customer_name })}</span>
                {paid && <span className="text-sm">{paidText(paid, t, locale)}</span>}
              </span>
              <BookingBadge status={b.status} t={t} />
            </Link>
          </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function BookingsPage() {
  const [{ t, locale }, bookings] = await Promise.all([getI18n(), listMyBookings()]);
  // A shop's day can run past midnight, so yesterday's unfinished booking still counts as upcoming.
  const yesterday = new Date(Date.now() - 18 * 3_600_000).toISOString().slice(0, 10);
  const upcoming = bookings.filter((b) => isActiveBooking(b.status) && b.business_date >= yesterday).reverse();
  const past = bookings.filter((b) => !upcoming.includes(b));
  return (
    <div className="mx-auto grid max-w-3xl gap-10 py-12">
      <h1 className="text-4xl">{t('nav.bookings')}</h1>
      {bookings.length === 0 && <EmptyState title={t('bk.empty.title')} body={t('bk.empty.body')}><Link href="/salons" className={buttonVariants()}>{t('home.browse')}</Link></EmptyState>}
      <List title={t('bk.upcoming')} bookings={upcoming} t={t} locale={locale} />
      <List title={t('bk.past')} bookings={past} t={t} locale={locale} />
    </div>
  );
}
