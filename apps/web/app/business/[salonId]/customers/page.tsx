import { notFound } from 'next/navigation';
import { can, formatBdPhone, formatBdt, formatDay, formatNumber } from '@ketedei/business-logic';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { TextField } from '@/components/ui/field';
import { Pager, toOffset, toPage } from '@/components/ui/pager';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { getMySalon } from '@/services/salons';

type Props = { params: Promise<{ salonId: string }>; searchParams: Promise<{ q?: string; offset?: string }> };

export default async function CustomersPage({ params, searchParams }: Props) {
  const [{ t, locale }, { db, salon, role }, raw] = await Promise.all([getI18n(), getMySalon((await params).salonId), searchParams]);
  if (!can(role, 'money.view')) notFound();
  const q = String(raw.q ?? '').trim().slice(0, 80);
  const offset = toOffset(raw.offset);
  const { rows, more } = toPage(must(await db.rpc('salon_customers', { p_salon_id: salon.id, p_query: q, p_offset: offset })));
  return (
    <div className="grid gap-8">
      <div className="grid gap-2"><h1 className="text-3xl">{t('biz.tab.customers')}</h1><p className="text-muted">{t('cus.lead')}</p></div>
      <form role="search" className="flex flex-wrap items-end gap-4">
        <TextField key={q} label={t('cus.query')} name="q" type="search" defaultValue={q} className="w-full sm:w-80" />
        <Button type="submit">{t('find.submit')}</Button>
      </form>
      {rows.length === 0 ? <EmptyState title={t('people.empty')} /> : (
        <ul className="border-t border-line">
          {rows.map((c) => (
            <li key={c.key} className="grid gap-x-8 gap-y-3 border-b border-line py-4 md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <p className="font-heading text-lg font-bold">{c.name}</p>
                <p className="text-sm text-muted">{c.phone && <a className="underline tabular-nums" href={`tel:${c.phone}`}>{formatBdPhone(c.phone)}</a>}{!c.registered && ` · ${t('cus.walk')}`}</p>
              </div>
              <dl className="flex flex-wrap gap-x-8 gap-y-2">
                {[[t('cus.visits'), formatNumber(Number(c.visits), locale)], [t('cus.last'), c.last_visit ? formatDay(c.last_visit, locale, 'short') : t('cus.none')], [t('cus.spent'), formatBdt(c.spent, locale)],
                  ...(Number(c.no_shows) > 0 ? [[t('rep.no_show'), formatNumber(Number(c.no_shows), locale)]] : [])].map(([label, value]) => (
                  <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="tabular-nums">{value}</dd></div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
      <Pager offset={offset} more={more} t={t} href={(at) => `/business/${salon.id}/customers?${new URLSearchParams({ q, offset: String(at) })}`} />
    </div>
  );
}
