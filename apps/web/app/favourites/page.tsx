import type { Metadata } from 'next';
import Link from 'next/link';
import { SalonList } from '@/components/salon-list';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { salonsById } from '@/services/salons';
import { requireProfile } from '@/services/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('nav.favourites') });

export default async function FavouritesPage() {
  const [{ t, locale }, { db, user }] = await Promise.all([getI18n(), requireProfile()]);
  const saved = must(await db.from('favorites').select('salon_id').eq('profile_id', user.id).order('created_at', { ascending: false })).map((f) => f.salon_id);
  const salons = await salonsById(db, saved);
  return (
    <div className="grid gap-10 py-12">
      <h1 className="text-4xl">{t('nav.favourites')}</h1>
      {salons.length ? <SalonList salons={salons} t={t} locale={locale} /> : (
        <EmptyState title={t('fav.empty.title')} body={t('fav.empty.body')}><Link href="/salons" className={buttonVariants()}>{t('home.browse')}</Link></EmptyState>
      )}
    </div>
  );
}
