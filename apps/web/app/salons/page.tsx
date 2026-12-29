import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { localName } from '@ketedei/business-logic';
import { salonSearchSchema, type SalonSearch } from '@ketedei/validation';
import { CategoryFilter } from '@/components/category-grid';
import { SalonList } from '@/components/salon-list';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SelectField, TextField } from '@/components/ui/field';
import { getI18n } from '@/lib/i18n';
import { userClient } from '@/lib/supabase';
import { listDistricts, PAGE_SIZE, searchSalons } from '@/services/salons';
import { NearMe } from './near-me';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('find.title') });

const toQuery = (search: Partial<SalonSearch>) =>
  new URLSearchParams(Object.entries(search).filter(([, v]) => v !== undefined && v !== '' && v !== 0).map(([k, v]) => [k, String(v)])).toString();

export default async function SalonsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const [{ t, locale }, raw, db, districts] = await Promise.all([getI18n(), searchParams, userClient(), listDistricts()]);
  const search = salonSearchSchema.parse(raw);
  const { salons, more } = await searchSalons(db, search);
  const near = search.lat !== undefined && search.lng !== undefined;
  const filtered = Boolean(search.q || search.category || search.district || search.audience || search.open || near);

  return (
    <div className="grid gap-8 py-10">
      <h1 className="text-4xl font-extrabold sm:text-5xl">{t('find.title')}</h1>
      <CategoryFilter t={t} current={search.category} href={(category) => `/salons?${toQuery({ ...search, category, offset: 0 })}`} />
      <Form action="/salons" role="search" className="grid grid-cols-2 items-end gap-4 border-b border-line pb-8 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <TextField key={`q${search.q}`} label={t('find.query')} name="q" type="search" defaultValue={search.q} className="col-span-2 lg:col-span-1" />
        <SelectField key={`d${search.district}`} label={t('f.district')} name="district" defaultValue={search.district ?? ''}>
          <option value="">{t('find.district.all')}</option>
          {districts.map((d) => <option key={d.id} value={d.id}>{localName(d, locale)}</option>)}
        </SelectField>
        <SelectField key={`a${search.audience}`} label={t('find.audience')} name="audience" defaultValue={search.audience ?? ''}>
          <option value="">{t('find.audience.all')}</option>
          {(['men', 'women'] as const).map((a) => <option key={a} value={a}>{t(`audience.${a}`)}</option>)}
        </SelectField>
        <Button type="submit" className="col-span-2 lg:col-span-1">{t('find.submit')}</Button>
        {search.category && <input type="hidden" name="category" value={search.category} />}
        {near && <><input type="hidden" name="lat" value={search.lat} /><input type="hidden" name="lng" value={search.lng} /></>}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 col-span-2 lg:col-span-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input key={`o${search.open}`} type="checkbox" name="open" value="1" defaultChecked={search.open === '1'} className="size-5 accent-gold" /> {t('find.open')}
          </label>
          <NearMe query={toQuery({ ...search, lat: undefined, lng: undefined, offset: 0 })} active={near} />
          {filtered && <Link href="/salons" className="text-sm underline">{t('find.clear')}</Link>}
        </div>
      </Form>
      {salons.length > 0 ? <SalonList salons={salons} t={t} locale={locale} /> : filtered
        ? <EmptyState title={search.category ? t('cat.empty.title', { category: t(`cat.${search.category}`) }) : t('find.empty.title')} body={t('find.empty.body')} />
        : <EmptyState title={t('home.salons.empty.title')} body={t('home.salons.empty.body')} />}
      {more && (
        <Link href={`/salons?${toQuery({ ...search, offset: search.offset + PAGE_SIZE })}`} className={buttonVariants({ variant: 'outline', className: 'justify-self-start' })}>{t('find.more')}</Link>
      )}
    </div>
  );
}
