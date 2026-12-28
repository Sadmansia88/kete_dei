import { notFound } from 'next/navigation';
import { can, changePercent, formatBdt, formatDay, formatNumber, localName, niceCeiling, reportRange } from '@ketedei/business-logic';
import { BarChart } from '@/components/bar-chart';
import { PeriodTabs } from '@/components/period-tabs';
import { Stats } from '@/components/stats';
import { getI18n } from '@/lib/i18n';
import { salonReport } from '@/services/reports';
import { businessDate, getMySalon } from '@/services/salons';

type Props = { params: Promise<{ salonId: string }>; searchParams: Promise<{ days?: string }> };

export default async function RevenuePage({ params, searchParams }: Props) {
  const [{ t, locale }, { db, salon, role }, query] = await Promise.all([getI18n(), getMySalon((await params).salonId), searchParams]);
  if (!can(role, 'money.view')) notFound();
  const range = reportRange(query.days, await businessDate(db, salon.id));
  const r = await salonReport(db, salon.id, range);
  const n = (v: number) => formatNumber(v, locale);
  const tk = (v: number) => formatBdt(v, locale);
  const change = changePercent(r.taken, r.taken_before);
  const paidVisits = r.completed - r.unpaid;
  const top = niceCeiling(Math.max(0, ...r.days.map((d) => d.taken)));
  const cell = 'py-3 text-right tabular-nums';
  const head = 'py-2 text-sm font-normal text-muted';
  return (
    <div className="grid gap-10">
      <div className="grid gap-2"><h1 className="text-3xl">{t('biz.tab.revenue')}</h1><p className="max-w-prose text-muted">{t('rep.lead')}</p></div>
      <PeriodTabs path={`/business/${salon.id}/revenue`} days={range.days} t={t} />
      <section className="grid gap-1">
        <h2 className="text-base font-normal text-muted">{t('rep.taken')}</h2>
        <p className="font-heading text-5xl font-extrabold tabular-nums">{tk(r.taken)}</p>
        {change !== null && <p className="text-muted">{change === 0 ? t('rep.same') : t(change > 0 ? 'rep.up' : 'rep.down', { n: n(Math.abs(change)) })}</p>}
      </section>
      {r.days.length > 1 && (
        <BarChart title={t('rep.daily')} points={r.days.map((d) => ({ label: formatDay(d.date, locale, 'short'), value: d.taken, text: tk(d.taken) }))}
          top={top} formatted={{ top: tk(top), middle: tk(top / 2), zero: tk(0) }} table={{ summary: t('rep.table'), first: t('rep.date'), second: t('rep.taken') }} />
      )}
      <Stats items={[
        { label: t('rep.completed'), value: n(r.completed) },
        { label: t('rep.average'), value: paidVisits > 0 ? tk(Math.round(r.taken / paidVisits)) : '–' },
        { label: t('rep.unpaid'), value: n(r.unpaid), note: r.unpaid > 0 ? t('rep.unpaid.hint', { amount: tk(r.unpaid_total) }) : undefined },
        { label: t('rep.taken_mobile'), value: tk(r.taken_mobile) },
        { label: t('rep.walk_in'), value: n(r.walk_in) }, { label: t('rep.no_show'), value: n(r.no_show) }, { label: t('rep.cancelled'), value: n(r.cancelled) },
      ]} />
      <section className="grid gap-2">
        <h2 className="text-xl">{t('rep.by_barber')}</h2>
        {r.barbers.length === 0 ? <p className="text-muted">{t('rep.empty')}</p> : (
          <table className="w-full"><thead><tr className="border-b border-line"><th className={`${head} text-left`}>{t('rep.name')}</th><th className={`${head} text-right`}>{t('rep.completed')}</th><th className={`${head} text-right`}>{t('rep.taken')}</th></tr></thead>
            <tbody>{r.barbers.map((b, i) => <tr key={i} className="border-b border-line"><td className="py-3 font-medium">{b.name}</td><td className={cell}>{n(b.completed)}</td><td className={cell}>{tk(b.taken)}</td></tr>)}</tbody></table>
        )}
      </section>
      <section className="grid gap-2">
        <h2 className="text-xl">{t('rep.by_service')}</h2>
        {r.services.length === 0 ? <p className="text-muted">{t('rep.empty')}</p> : (
          <table className="w-full"><thead><tr className="border-b border-line"><th className={`${head} text-left`}>{t('rep.name')}</th><th className={`${head} text-right`}>{t('rep.times')}</th><th className={`${head} text-right`}>{t('rep.listed')}</th></tr></thead>
            <tbody>{r.services.map((s, i) => <tr key={i} className="border-b border-line"><td className="py-3 font-medium">{localName(s, locale)}</td><td className={cell}>{n(s.times)}</td><td className={cell}>{tk(s.listed)}</td></tr>)}</tbody></table>
        )}
      </section>
    </div>
  );
}
