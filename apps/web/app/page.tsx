import Form from 'next/form';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CategoryGrid } from '@/components/category-grid';
import { SerialDemo } from '@/components/home/serial-demo';
import { SalonList } from '@/components/salon-list';
import { EmptyState } from '@/components/ui/empty-state';
import { formatNumber } from '@ketedei/business-logic';
import { getI18n } from '@/lib/i18n';
import { userClient } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { searchSalons } from '@/services/salons';

export default async function HomePage() {
  const [{ t, locale }, db] = await Promise.all([getI18n(), userClient()]);
  const { salons } = await searchSalons(db, { offset: 0 });

  return (
    <>
      {/* Always charcoal, like the painted boards in the shops, whichever theme is on. */}
      <section className="dark bleed bg-[#171717] text-ink">
        <div className="grid items-center gap-12 py-12 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div className="grid justify-items-start gap-6">
            <h1 className={cn('font-extrabold whitespace-nowrap', locale === 'bn' ? 'text-[2.6rem] leading-[1.2] sm:text-7xl sm:leading-[1.15]' : 'text-6xl leading-[0.98] sm:text-8xl')}><span className="block">{t('tagline.1')}</span><span className="block">{t('tagline.2')}</span></h1>
            <p className="max-w-[42ch] text-xl text-muted">{t('home.lead')}</p>
            <Form action="/salons" role="search" className="flex w-full max-w-lg rounded-md bg-[#f5f1e9] p-1.5 text-[#171717] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
              <label htmlFor="home-q" className="sr-only">{t('find.query')}</label>
              <input id="home-q" name="q" type="search" placeholder={t('find.query')} className="h-12 min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-[#635f58]" />
              <button type="submit" className={buttonVariants({ variant: 'gold', className: 'h-12' })}><Search aria-hidden /> {t('find.submit')}</button>
            </Form>
            <p className="flex flex-wrap gap-x-6 gap-y-2"><Link href="/salons" className="underline underline-offset-4">{t('home.browse')}</Link><Link href="/business/new" className="underline underline-offset-4">{t('home.register')}</Link></p>
          </div>
          <SerialDemo />
        </div>
      </section>

      <section className="grid gap-6 pt-14">
        <h2 className="text-3xl sm:text-4xl">{t('cat.title')}</h2>
        <CategoryGrid t={t} />
      </section>

      <section id="salons" className="scroll-mt-8 pt-16">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-3xl sm:text-4xl">{t('home.salons')}</h2>
          {salons.length > 0 && <Link href="/salons" className="underline underline-offset-4">{t('home.near')}</Link>}
        </div>
        {salons.length === 0 ? <EmptyState title={t('home.salons.empty.title')} body={t('home.salons.empty.body')} /> : <SalonList salons={salons.slice(0, 6)} t={t} locale={locale} />}
      </section>

      <section className="pt-20">
        <h2 className="mb-8 text-3xl sm:text-4xl">{t('how.title')}</h2>
        <ol className="grid gap-8 md:grid-cols-3">
          {([1, 2, 3] as const).map((n) => (
            <li key={n} className="grid grid-cols-[auto_1fr] gap-x-5 border-t-2 border-ink pt-4">
              <span aria-hidden className="font-heading text-5xl leading-none font-extrabold text-gold-ink tabular-nums">{formatNumber(n, locale)}</span>
              <div className="grid content-start gap-1"><h3 className="text-xl">{t(`how.${n}`)}</h3><p className="text-muted">{t(`how.${n}.body`)}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-20 grid items-center gap-6 rounded-lg bg-gold p-8 text-on-gold md:grid-cols-[1fr_auto] md:p-10">
        <div className="grid gap-2"><h2 className="text-3xl sm:text-4xl">{t('home.owner.title')}</h2><p className="max-w-[60ch] text-lg">{t('home.owner.body')}</p></div>
        <Link href="/business/new" className="inline-flex h-13 items-center justify-center rounded-md bg-[#171717] px-7 font-semibold text-[#f5f1e9] transition hover:bg-[#171717]/85 active:scale-[0.97]">{t('home.register')}</Link>
      </section>
    </>
  );
}
