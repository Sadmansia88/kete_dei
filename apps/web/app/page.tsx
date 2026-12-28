import Link from 'next/link';
import { localName } from '@ketedei/business-logic';
import { buttonVariants } from '@/components/ui/button';
import { SalonList } from '@/components/salon-list';
import { EmptyState } from '@/components/ui/empty-state';
import { PriceList } from '@/components/price-list';
import { getI18n } from '@/lib/i18n';
import { userClient } from '@/lib/supabase';
import { getSalonBySlug, searchSalons } from '@/services/salons';

export default async function HomePage() {
  const [{ t, locale }, db] = await Promise.all([getI18n(), userClient()]);
  const { salons } = await searchSalons(db, { offset: 0 });
  // The board in the hero is a real salon's price list, or it is not shown.
  const featured = salons[0] ? await getSalonBySlug(salons[0].slug) : null;
  const board = featured && featured.services.length > 0 ? featured : null;

  return (
    <>
      <section className={`grid items-center gap-12 py-14 lg:py-24 ${board ? 'lg:grid-cols-[1.15fr_1fr]' : ''}`}>
        <div className="grid justify-items-start gap-6">
          <h1 className="text-5xl leading-[1.02] font-extrabold sm:text-7xl">
            <span className="block">{t('tagline.1')}</span>
            <span className="block text-gold-ink">{t('tagline.2')}</span>
          </h1>
          <p className="max-w-[46ch] text-lg text-muted">{t('home.lead')}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/salons" className={buttonVariants()}>{t('home.browse')}</Link>
            <Link href="/business/new" className={buttonVariants({ variant: 'outline' })}>{t('home.register')}</Link>
          </div>
        </div>
        {board && (
          // Always charcoal, like the painted boards in the shops, whichever theme is on.
          <div className="dark rounded-lg bg-[#171717] p-6 text-ink ring-1 ring-line sm:p-8">
            <div className="mb-6 border-b-2 border-gold pb-4">
              <p className="text-sm text-gold-ink">{t('salon.prices')}</p>
              <h2 className="text-2xl"><Link href={`/salons/${board.slug}`} className="hover:underline">{localName(board, locale)}</Link></h2>
              <p className="text-sm text-muted">{board.area}, {board.district && localName(board.district, locale)}</p>
            </div>
            <PriceList services={board.services.slice(0, 5)} locale={locale} />
          </div>
        )}
      </section>

      <section id="salons" className="scroll-mt-8 border-t border-line pt-12">
        <h2 className="mb-6 text-3xl">{t('home.salons')}</h2>
        {salons.length === 0 ? (
          <EmptyState title={t('home.salons.empty.title')} body={t('home.salons.empty.body')} />
        ) : (
          <SalonList salons={salons.slice(0, 6)} t={t} locale={locale} />
        )}
      </section>

      <section className="mt-16 grid items-end gap-6 border-t-2 border-gold pt-8 md:grid-cols-[1fr_auto]">
        <div className="grid gap-2">
          <h2 className="text-3xl">{t('home.owner.title')}</h2>
          <p className="max-w-[60ch] text-muted">{t('home.owner.body')}</p>
        </div>
        <Link href="/business/new" className={buttonVariants({ variant: 'gold' })}>{t('home.register')}</Link>
      </section>
    </>
  );
}
