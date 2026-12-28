import type { Metadata } from 'next';
import { formatBdt, formatDate, localName } from '@ketedei/business-logic';
import { EmptyState } from '@/components/ui/empty-state';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { requireSuperAdmin } from '@/services/session';
import { EndButton, FeeButton, PlanButton } from './manage';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.subscriptions') });

export default async function AdminSubscriptionsPage() {
  const [{ t, locale }, { db }] = await Promise.all([getI18n(), requireSuperAdmin()]);
  const [plans, salons] = await Promise.all([
    db.from('subscription_plans').select('*').order('monthly_price_bdt').order('name').then(must),
    db.from('salons').select('id, name, name_bn, area, salon_subscriptions(status, current_period_end, plan:subscription_plans(id, name))')
      .in('status', ['approved', 'suspended']).neq('salon_subscriptions.status', 'cancelled').order('name').limit(1000).then(must),
  ]);
  const offered = plans.filter((p) => p.is_active);
  return (
    <div className="grid gap-10 py-10">
      <div className="grid gap-2"><h1 className="text-4xl">{t('adm.subscriptions')}</h1><p className="max-w-prose text-muted">{t('sub.lead')}</p></div>
      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{t('sub.plans')}</h2><PlanButton /></div>
        {plans.length === 0 ? <p className="text-muted">{t('sub.plan.none')}</p> : (
          <ul className="border-t border-line">{plans.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-3">
              <p className="mr-auto"><span className="font-semibold">{p.name}</span> · {t('sub.month', { price: formatBdt(p.monthly_price_bdt, locale) })}{!p.is_active && <span className="text-muted"> · {t('sub.plan.off')}</span>}</p>
              <PlanButton plan={p} />
            </li>
          ))}</ul>
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="text-2xl">{t('sub.salons')}</h2>
        {salons.length === 0 ? <EmptyState title={t('sub.none.salons')} /> : (
          <ul className="border-t border-line">{salons.map((s) => {
            const sub = s.salon_subscriptions[0];
            const late = sub !== undefined && Date.parse(sub.current_period_end) < Date.now();
            const name = localName(s, locale);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line py-4">
                <div className="mr-auto grid gap-0.5">
                  <p className="font-heading text-lg font-bold">{name}</p>
                  <p className={late ? 'text-sm text-danger' : 'text-sm text-muted'}>{sub ? `${sub.plan?.name} · ${t(late ? 'sub.late' : 'sub.until', { date: formatDate(sub.current_period_end, locale) })}` : t('sub.none')}</p>
                </div>
                {offered.length > 0 && <FeeButton salonId={s.id} name={name} plans={offered} current={sub?.plan?.id} />}
                {sub && <EndButton salonId={s.id} name={name} />}
              </li>
            );
          })}</ul>
        )}
      </section>
    </div>
  );
}
