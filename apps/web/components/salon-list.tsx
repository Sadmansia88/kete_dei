import Link from 'next/link';
import { formatBdt, formatDistance, localName } from '@ketedei/business-logic';
import type { Translate } from '@ketedei/i18n';
import type { Locale } from '@ketedei/types';
import { CategoryIcon } from './category-icon';
import { OpenSign } from './open-sign';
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
            <Link href={`/salons/${s.slug}`} className="group grid gap-3 rounded-lg">
              {photo ? (
                <img src={photo} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover transition-[filter] group-hover:brightness-90" />
              ) : (
                <span aria-hidden className="dark relative grid aspect-[3/2] place-items-center overflow-hidden rounded-lg bg-[#24221f] text-ink"><CategoryIcon category="haircut" className="size-20" /><span className="pole absolute inset-x-0 bottom-0 h-2.5" /></span>
              )}
              <span className="grid gap-0.5">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-heading text-xl font-bold group-hover:underline">{localName(s, locale)}</span>
                  {s.distance_km !== null && <span className="shrink-0 text-sm text-muted tabular-nums">{formatDistance(s.distance_km, locale)}</span>}
                </span>
                <span className="text-sm text-muted">
                  {s.area}, {localName({ name: s.district_name, name_bn: s.district_name_bn }, locale)} · {t(`audience.${s.audience}`)}
                </span>
                {s.rating !== null && <span className="text-sm"><Rating rating={s.rating} count={s.review_count} t={t} locale={locale} /></span>}
                <span className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
                  <OpenSign open={s.is_open} t={t} />
                  {s.min_price !== null && <span className="font-semibold tabular-nums">{t('find.from', { price: formatBdt(s.min_price, locale) })}</span>}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
