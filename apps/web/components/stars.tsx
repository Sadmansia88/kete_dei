import { Star } from 'lucide-react';
import type { Translate } from '@ketedei/i18n';
import { formatNumber } from '@ketedei/business-logic';
import type { Locale } from '@ketedei/types';

export function Stars({ rating, t, locale }: { rating: number; t: Translate; locale: Locale }) {
  return (
    <span role="img" aria-label={t('rev.stars', { n: formatNumber(rating, locale) })} className="inline-flex text-gold-ink">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-4" fill={n <= Math.round(rating) ? 'currentColor' : 'none'} aria-hidden />)}
    </span>
  );
}
export const reviewCount = (n: number, t: Translate, locale: Locale) => (n === 1 ? t('rev.count.one') : t('rev.count', { n: formatNumber(n, locale) }));

/** "4.5 · 12 reviews" */
export function Rating({ rating, count, t, locale }: { rating: number; count: number; t: Translate; locale: Locale }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Star className="size-4 text-gold-ink" fill="currentColor" aria-hidden />
      <span className="font-semibold tabular-nums">{formatNumber(rating, locale)}</span>
      <span className="text-muted">· {reviewCount(count, t, locale)}</span>
    </span>
  );
}
