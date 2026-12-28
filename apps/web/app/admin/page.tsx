import type { Metadata } from 'next';
import { formatBdt, formatDay, formatNumber, niceCeiling, reportRange } from '@ketedei/business-logic';
import { BarChart } from '@/components/bar-chart';
import { PeriodTabs } from '@/components/period-tabs';
import { Stats } from '@/components/stats';
import { getI18n } from '@/lib/i18n';
import { dhakaToday, platformReport } from '@/services/reports';
import { requireSuperAdmin } from '@/services/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.overview') });

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const [{ t, locale }, { db }, raw] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const range = reportRange(raw.days, dhakaToday());
  const r = await platformReport(db, range);
  const n = (v: number) => formatNumber(v, locale);
  const top = Math.max(2, niceCeiling(Math.max(0, ...r.days.map((d) => d.bookings))));
  return (
    <div className="grid gap-10 py-10">
      <h1 className="text-4xl">{t('adm.overview')}</h1>
      <section className="grid gap-3">
        <h2 className="text-xl">{t('adm.now')}</h2>
        <Stats items={[
          { label: t('adm.salons_live'), value: n(r.salons_live), href: '/admin/salons?status=approved' }, { label: t('adm.salons_pending'), value: n(r.salons_pending), href: '/admin/salons' },
          { label: t('adm.complaints_open'), value: n(r.complaints_open), href: '/admin/complaints' }, { label: t('adm.late'), value: n(r.subscriptions_late), href: '/admin/subscriptions' },
          { label: t('adm.accounts'), value: n(r.accounts), href: '/admin/users?view=accounts' },
        ]} />
      </section>
      <PeriodTabs path="/admin" days={range.days} t={t} />
      {r.days.length > 1 && (
        <BarChart title={t('adm.daily')} points={r.days.map((d) => ({ label: formatDay(d.date, locale, 'short'), value: d.bookings, text: n(d.bookings) }))}
          top={top} formatted={{ top: n(top), middle: top % 2 === 0 ? n(top / 2) : '', zero: n(0) }} table={{ summary: t('rep.table'), first: t('rep.date'), second: t('adm.bookings') }} />
      )}
      <Stats items={[
        { label: t('adm.bookings'), value: n(r.bookings) }, { label: t('rep.completed'), value: n(r.completed) }, { label: t('rep.cancelled'), value: n(r.cancelled) }, { label: t('rep.no_show'), value: n(r.no_show) },
        { label: t('rep.walk_in'), value: n(r.walk_in) }, { label: t('adm.accounts_new'), value: n(r.accounts_new) }, { label: t('adm.taken'), value: formatBdt(r.taken, locale) }, { label: t('adm.fees'), value: formatBdt(r.fees, locale) },
      ]} />
    </div>
  );
}
