import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Phone } from 'lucide-react';
import { formatBdPhone, formatClock, isOpenAt, localName, dhakaNow } from '@ketedei/business-logic';
import { PriceList } from '@/components/price-list';
import { StatusBadge } from '@/components/status-badge';
import { buttonVariants } from '@/components/ui/button';
import { getI18n } from '@/lib/i18n';
import { getSalonBySlug } from '@/services/salons';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ locale }, salon] = await Promise.all([getI18n(), getSalonBySlug((await params).slug)]);
  return salon ? { title: localName(salon, locale), description: salon.description ?? undefined } : {};
}

export default async function SalonPage({ params }: Props) {
  const [{ t, locale }, salon] = await Promise.all([getI18n(), getSalonBySlug((await params).slug)]);
  if (!salon) notFound();
  const now = new Date();
  const open = isOpenAt(salon.business_hours, now);
  const today = dhakaNow(now).weekday;
  const hours = [...salon.business_hours].sort((a, b) => a.weekday - b.weekday);

  return (
    <article className="py-12">
      <header className="mb-12 grid gap-3">
        {salon.status !== 'approved' && <StatusBadge status={salon.status} t={t} />}
        <h1 className="text-4xl font-extrabold sm:text-6xl">{localName(salon, locale)}</h1>
        <p className="text-muted">
          {salon.area}, {salon.district && localName(salon.district, locale)} · {t(`audience.${salon.audience}`)} ·{' '}
          <span className={open ? 'font-semibold text-success' : 'font-semibold text-danger'}>{t(open ? 'salon.open' : 'salon.closed')}</span>
        </p>
        {salon.description && <p className="max-w-[60ch] text-lg">{salon.description}</p>}
      </header>
      <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 className="mb-6 border-b-2 border-gold pb-3 text-2xl">{t('salon.prices')}</h2>
          {salon.services.length ? <PriceList services={salon.services} locale={locale} /> : <p className="text-muted">{t('salon.prices.empty')}</p>}
        </section>
        <aside className="grid content-start gap-8">
          <section className="grid justify-items-start gap-3">
            <a href={`tel:${salon.phone}`} className={buttonVariants({ variant: 'gold' })}><Phone aria-hidden /> {t('salon.call')}</a>
            <p className="tabular-nums">{formatBdPhone(salon.phone)}</p>
            <p className="text-sm text-muted">{t('salon.booking_note')}</p>
          </section>
          <section>
            <h2 className="mb-2 text-lg">{t('salon.address')}</h2>
            <p>{salon.address_line}, {salon.area}, {salon.district && localName(salon.district, locale)}</p>
          </section>
          <section>
            <h2 className="mb-2 text-lg">{t('salon.hours')}</h2>
            <dl className="grid gap-1.5">
              {hours.map((h) => (
                <div key={h.weekday} className={`flex justify-between gap-4 ${h.weekday === today ? 'font-semibold' : 'text-muted'}`}>
                  <dt>{t(`day.${h.weekday}` as 'day.0')}</dt>
                  <dd className="tabular-nums">
                    {h.is_closed || !h.opens_at || !h.closes_at ? t('day.closed') : `${formatClock(h.opens_at, locale)} – ${formatClock(h.closes_at, locale)}`}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
    </article>
  );
}
