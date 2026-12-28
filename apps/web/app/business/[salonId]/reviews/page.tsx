import { ReviewItem } from '@/components/review-item';
import { Rating } from '@/components/stars';
import { EmptyState } from '@/components/ui/empty-state';
import { PAGE, Pager, toOffset, toPage } from '@/components/ui/pager';
import { getI18n } from '@/lib/i18n';
import { getMySalon, listReviews, salonsById } from '@/services/salons';

type Props = { params: Promise<{ salonId: string }>; searchParams: Promise<{ offset?: string }> };

export default async function SalonReviewsPage({ params, searchParams }: Props) {
  const [{ t, locale }, { db, salon }, raw] = await Promise.all([getI18n(), getMySalon((await params).salonId), searchParams]);
  const offset = toOffset(raw.offset);
  const [list, [card]] = await Promise.all([listReviews(db, salon.id, PAGE + 1, offset), salonsById(db, [salon.id])]);
  const { rows, more } = toPage(list);
  return (
    <div className="grid gap-6">
      <h1 className="text-3xl">{t('biz.tab.reviews')}</h1>
      {card?.rating != null && <p className="text-lg"><Rating rating={card.rating} count={card.review_count} t={t} locale={locale} /></p>}
      {rows.length === 0 ? <EmptyState title={t('rev.none')} body={t('rev.none.salon')} /> : <ul className="border-t border-line">{rows.map((r) => <ReviewItem key={r.id} review={r} t={t} locale={locale} />)}</ul>}
      <Pager offset={offset} more={more} t={t} href={(at) => `/business/${salon.id}/reviews?offset=${at}`} />
    </div>
  );
}
