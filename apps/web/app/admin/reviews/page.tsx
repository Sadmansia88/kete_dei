import type { Metadata } from 'next';
import Link from 'next/link';
import { localName } from '@ketedei/business-logic';
import { ReviewItem } from '@/components/review-item';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { PAGE, Pager, toOffset, toPage } from '@/components/ui/pager';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { requireSuperAdmin } from '@/services/session';
import { ModerateButton } from './moderate';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.reviews') });

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string; offset?: string }> }) {
  const [{ t, locale }, { db }, raw] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const status = raw.status === 'hidden' ? 'hidden' : 'published';
  const offset = toOffset(raw.offset);
  const { rows, more } = toPage(must(await db.from('reviews').select('id, author_name, rating, comment, created_at, salon:salons(slug, name, name_bn)').eq('status', status)
    .order('created_at', { ascending: false }).order('id').range(offset, offset + PAGE)));
  return (
    <div className="grid gap-8 py-10">
      <div className="grid gap-2"><h1 className="text-4xl">{t('adm.reviews')}</h1><p className="max-w-prose text-muted">{t('adm.rev.lead')}</p></div>
      <LinkTabs label={t('adm.reviews')} tabs={(['published', 'hidden'] as const).map((s) => ({ href: `/admin/reviews?status=${s}`, text: t(s === 'hidden' ? 'adm.hidden' : 'adm.rev.published'), current: s === status }))} />
      {rows.length === 0 ? <EmptyState title={t('admin.empty')} /> : (
        <ul>{rows.map((r) => (
          <ReviewItem key={r.id} review={r} t={t} locale={locale}>
            {r.salon && <Link href={`/salons/${r.salon.slug}`} className="text-sm underline">{localName(r.salon, locale)}</Link>}
            <ModerateButton id={r.id} hidden={status === 'hidden'} author={r.author_name} />
          </ReviewItem>
        ))}</ul>
      )}
      <Pager offset={offset} more={more} t={t} href={(at) => `/admin/reviews?status=${status}&offset=${at}`} />
    </div>
  );
}
