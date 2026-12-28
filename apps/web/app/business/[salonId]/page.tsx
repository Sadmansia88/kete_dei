import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { can, formatNumber, remainingSetup } from '@ketedei/business-logic';
import { getI18n } from '@/lib/i18n';
import { must, mustSucceed } from '@/lib/api/errors';
import { getMySalon, listBarbers, listSalonServices } from '@/services/salons';
import { ResubmitButton } from './resubmit';

export default async function OverviewPage({ params }: { params: Promise<{ salonId: string }> }) {
  const [{ t, locale }, { db, salon, role }] = await Promise.all([getI18n(), getMySalon((await params).salonId)]);
  const owner = can(role, 'verification.view');
  const [services, barbers, members, verification] = await Promise.all([
    listSalonServices(db, salon.id),
    listBarbers(db, salon.id),
    db.from('salon_members').select('id').eq('salon_id', salon.id).then(must),
    owner ? db.from('salon_verifications').select('decision_reason').eq('salon_id', salon.id).maybeSingle() : null,
  ]);
  if (verification) mustSucceed(verification);
  const active = services.filter((s) => s.is_active).length;
  const steps = remainingSetup(salon, active, barbers.filter((b) => b.is_active).length);
  const reason = verification?.data?.decision_reason;

  return (
    <div className="grid gap-10">
      <h1 className="text-3xl">{t('biz.tab.overview')}</h1>
      <section className="grid justify-items-start gap-3 border-l-4 border-gold pl-5">
        <h2 className="text-xl">{t(`status.${salon.status}`)}</h2>
        <p className="text-muted">{t(`biz.status.${salon.status}`)}</p>
        {reason && <p className="max-w-prose whitespace-pre-line">{reason}</p>}
        {salon.status === 'rejected' && owner && <ResubmitButton salonId={salon.id} />}
      </section>
      <dl className="grid grid-cols-2 border-y border-line">
        {([['biz.count.services', active], ['biz.count.team', members.length]] as const).map(([label, count]) => (
          <div key={label} className="grid gap-1 py-5 pr-4 not-first:border-l not-first:border-line not-first:pl-6">
            <dt className="text-sm text-muted">{t(label)}</dt>
            <dd className="font-heading text-4xl font-bold tabular-nums">{formatNumber(count, locale)}</dd>
          </div>
        ))}
      </dl>
      {can(role, 'salon.edit') && (
        <section className="grid gap-3">
          <h2 className="text-xl">{t('biz.setup.title')}</h2>
          {steps.length === 0 ? <p className="text-muted">{t('biz.setup.done')}</p> : (
            <ul>
              {steps.map((step) => (
                <li key={step} className="border-b border-line">
                  <Link href={`/business/${salon.id}/${step === 'services' || step === 'barbers' ? step : 'profile'}`} className="flex items-center justify-between py-3.5 font-medium hover:underline">
                    {t(`biz.setup.${step}`)} <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
