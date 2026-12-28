import Link from 'next/link';
import { formatBdt, formatDistance, localName } from '@ketedei/business-logic';
import type { Translate } from '@ketedei/i18n';
import type { Locale } from '@ketedei/types';
import { Rating } from './stars';
import { photoUrl } from '@/lib/photos';
import type { FoundSalon } from '@/services/salons';

export function SalonList({ salons, t, locale }: { salons: FoundSalon[]; t: Translate; locale: Locale }) {
  return (
    <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {salons.map((s) => {
        const photo = photoUrl(s.cover_path);
        return (
          <li key={s.id}>
            <Link href={`/salons/${s.slug}`} className="group grid gap-3">
              {photo ? (
                <img src={photo} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" />
              ) : (
                <span aria-hidden className="grid aspect-[3/2] place-items-center rounded-lg bg-sunken px-6 text-center font-heading text-2xl font-bold text-muted">{localName(s, locale)}</span>
              )}
              <span className="grid gap-0.5">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-heading text-lg font-bold group-hover:underline">{localName(s, locale)}</span>
                  {s.distance_km !== null && <span className="shrink-0 text-sm text-muted tabular-nums">{formatDistance(s.distance_km, locale)}</span>}
                </span>
                <span className="text-sm text-muted">
                  {s.area}, {localName({ name: s.district_name, name_bn: s.district_name_bn }, locale)} · {t(`audience.${s.audience}`)}
                </span>
                {s.rating !== null && <span className="text-sm"><Rating rating={s.rating} count={s.review_count} t={t} locale={locale} /></span>}
                <span className="text-sm">
                  <span className={s.is_open ? 'font-semibold text-success' : 'text-muted'}>{t(s.is_open ? 'salon.open' : 'salon.closed')}</span>
                  {s.min_price !== null && <> · {t('find.from', { price: formatBdt(s.min_price, locale) })}</>}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
