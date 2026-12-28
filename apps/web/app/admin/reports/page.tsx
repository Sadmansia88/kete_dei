import type { Metadata } from 'next';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { formatBdt, formatDate, formatNumber, localName, reportRange } from '@ketedei/business-logic';
import { PeriodTabs } from '@/components/period-tabs';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { getI18n } from '@/lib/i18n';
import { dhakaToday, salonRows } from '@/services/reports';
import { requireSuperAdmin } from '@/services/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.reports') });

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const [{ t, locale }, { db }, raw] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const range = reportRange(raw.days, dhakaToday());
  const rows = await salonRows(db, range);
  const n = (v: number) => formatNumber(Number(v), locale);
  const head = 'py-2 font-normal text-muted whitespace-nowrap';
  const cell = 'px-3 py-3 text-right tabular-nums whitespace-nowrap';
  return (
    <div className="grid gap-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">{t('adm.reports')}</h1>
        {rows.length > 0 && <a href={`/admin/reports/csv?days=${range.days}`} download className={buttonVariants({ variant: 'outline' })}><Download aria-hidden /> {t('adm.csv')}</a>}
      </div>
      <PeriodTabs path="/admin/reports" days={range.days} t={t} />
      {rows.length === 0 ? <EmptyState title={t('sub.none.salons')} /> : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('adm.reports')}>
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line">
              <th className={`${head} text-left`}>{t('adm.salon')}</th>
              {(['adm.bookings', 'rep.completed', 'rep.cancelled', 'rep.no_show', 'adm.taken', 'rev.rating', 'adm.fees', 'sub.plan'] as const).map((k) => <th key={k} className={`${head} px-3 text-right`}>{t(k)}</th>)}
            </tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.salon_id} className="border-b border-line">
                <td className="min-w-40 py-3 pr-3"><Link href={`/salons/${r.slug}`} className="font-semibold underline">{localName(r, locale)}</Link><span className="block text-muted">{r.area}{r.status !== 'approved' && ` · ${t(`status.${r.status}`)}`}</span></td>
                <td className={cell}>{n(r.bookings)}</td><td className={cell}>{n(r.completed)}</td><td className={cell}>{n(r.cancelled)}</td><td className={cell}>{n(r.no_shows)}</td>
                <td className={cell}>{formatBdt(r.taken, locale)}</td><td className={cell}>{r.rating === null ? '–' : `${n(r.rating)} (${n(r.review_count)})`}</td><td className={cell}>{formatBdt(r.fees, locale)}</td>
                <td className={cell}>{r.plan ? `${r.plan}, ${formatDate(r.paid_until, locale)}` : '–'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
