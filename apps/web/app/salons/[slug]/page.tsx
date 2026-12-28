import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Phone } from 'lucide-react';
import { closesNextDay, dhakaNow, directionsUrl, formatBdPhone, formatClock, localName, openShift } from '@ketedei/business-logic';
import { FavouriteButton } from '@/components/favourite-button';
import { ReviewItem } from '@/components/review-item';
import { Rating } from '@/components/stars';
import { PriceList } from '@/components/price-list';
import { StatusBadge } from '@/components/status-badge';
import { buttonVariants } from '@/components/ui/button';
import { getI18n } from '@/lib/i18n';
import { photoUrl } from '@/lib/photos';
import { getUser, userClient } from '@/lib/supabase';
import { favouriteIds, getSalonBySlug, listReviews, salonsById } from '@/services/salons';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ locale }, salon] = await Promise.all([getI18n(), getSalonBySlug((await params).slug)]);
  return salon ? { title: localName(salon, locale), description: salon.description ?? undefined } : {};
}

export default async function SalonPage({ params }: Props) {
  const [{ t, locale }, salon] = await Promise.all([getI18n(), getSalonBySlug((await params).slug)]);
  if (!salon) notFound();
  const now = new Date();
  const shift = openShift(salon.business_hours, now);
  const open = shift !== null;
  const today = shift ?? dhakaNow(now).weekday;
  const [user, db] = await Promise.all([getUser(), userClient()]);
  const [favourites, reviews, [card]] = await Promise.all([favouriteIds(db, user?.id), listReviews(db, salon.id), salonsById(db, [salon.id])]);
  const saved = favourites.has(salon.id);
  const bookable = salon.status === 'approved' && salon.services.length > 0 && salon.barbers.length > 0;
  const photo = photoUrl(salon.cover_path);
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
        {card?.rating != null && <p><a href="#reviews" className="hover:underline"><Rating rating={card.rating} count={card.review_count} t={t} locale={locale} /></a></p>}
        {salon.description && <p className="max-w-[60ch] text-lg">{salon.description}</p>}
        <div className="mt-2 flex flex-wrap gap-3">
          {bookable && <Link href={`/book/${salon.slug}`} className={buttonVariants({ variant: 'gold' })}>{t('salon.book')}</Link>}
          {salon.status === 'approved' && <FavouriteButton salonId={salon.id} saved={saved} signedIn={user !== null} />}
        </div>
      </header>
      {photo && <img src={photo} alt={t('photo.alt', { salon: localName(salon, locale) })} className="mb-12 aspect-[16/9] w-full rounded-lg object-cover sm:aspect-[21/9]" />}
      <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid content-start gap-12">
        <section>
          <h2 className="mb-6 border-b-2 border-gold pb-3 text-2xl">{t('salon.prices')}</h2>
          {salon.services.length ? <PriceList services={salon.services} locale={locale} /> : <p className="text-muted">{t('salon.prices.empty')}</p>}
        </section>
        {salon.status === 'approved' && (
          <section id="reviews">
            <h2 className="border-b-2 border-gold pb-3 text-2xl">{t('biz.tab.reviews')}</h2>
            {reviews.length === 0 ? <p className="pt-5 text-muted">{t('rev.none')}</p> : <ul>{reviews.map((r) => <ReviewItem key={r.id} review={r} t={t} locale={locale} />)}</ul>}
          </section>
        )}
        </div>
        <aside className="grid content-start gap-8">
          <section className="grid justify-items-start gap-3">
            <a href={`tel:${salon.phone}`} className={buttonVariants({ variant: 'outline' })}><Phone aria-hidden /> {t('salon.call')}</a>
            <p className="tabular-nums">{formatBdPhone(salon.phone)}</p>
            {!bookable && <p className="text-sm text-muted">{t('salon.call_to_book')}</p>}
          </section>
          <section>
            <h2 className="mb-2 text-lg">{t('salon.address')}</h2>
            <p>{salon.address_line}, {salon.area}, {salon.district && localName(salon.district, locale)}</p>
            {salon.latitude !== null && salon.longitude !== null && (
              <a href={directionsUrl(salon.latitude, salon.longitude)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 underline"><MapPin className="size-4" aria-hidden /> {t('salon.directions')}</a>
            )}
          </section>
          <section>
            <h2 className="mb-2 text-lg">{t('salon.hours')}</h2>
            <dl className="grid gap-1.5">
              {hours.map((h) => (
                <div key={h.weekday} className={`flex justify-between gap-4 ${h.weekday === today ? 'font-semibold' : 'text-muted'}`}>
                  <dt>{t(`day.${h.weekday}` as 'day.0')}</dt>
                  <dd className="tabular-nums">
                    {h.is_closed || !h.opens_at || !h.closes_at ? t('day.closed') : `${formatClock(h.opens_at, locale)} – ${formatClock(h.closes_at, locale)}${closesNextDay(h.opens_at, h.closes_at) ? ` (${t('salon.next_day')})` : ''}`}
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
