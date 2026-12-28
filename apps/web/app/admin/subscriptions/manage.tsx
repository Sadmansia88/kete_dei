'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatBdt } from '@ketedei/business-logic';
import type { SubscriptionPlan } from '@ketedei/types';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextField } from '@/components/ui/field';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function PlanButton({ plan }: { plan?: SubscriptionPlan }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [open, setOpen] = useState(false);
  const label = t(plan ? 'sub.plan.edit' : 'sub.plan.add');
  return (
    <>
      <Button size="sm" variant="outline" aria-label={plan && `${label}: ${plan.name}`} onClick={() => setOpen(true)}>{plan ? t('action.edit') : label}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={label}>
        <form method="post" noValidate className="grid gap-5" onSubmit={(e) => {
          const { name, price, is_active } = formValues(e);
          submit({ method: plan ? 'PATCH' : 'POST', path: plan ? `/admin/plans/${plan.id}` : '/admin/plans', body: { name, price, is_active: is_active === 'on' }, success: t('action.saved'),
            onSuccess: () => { setOpen(false); router.refresh(); } });
        }}>
          <TextField label={t('sub.plan.name')} name="name" defaultValue={plan?.name} error={errors.name} />
          <TextField label={t('sub.plan.price')} name="price" inputMode="decimal" defaultValue={plan?.monthly_price_bdt} error={errors.price} />
          <label className="flex items-center gap-3"><input type="checkbox" name="is_active" defaultChecked={plan?.is_active ?? true} className="size-5 accent-gold" /> {t('sub.plan.active')}</label>
          <Button type="submit" pending={pending} className="justify-self-start">{t('action.save')}</Button>
        </form>
      </Dialog>
    </>
  );
}

type FeeProps = { salonId: string; name: string; plans: SubscriptionPlan[]; current?: string };
export function FeeButton(props: FeeProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" aria-label={`${t('sub.record')}: ${props.name}`} onClick={() => setOpen(true)}>{t('sub.record')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={`${t('sub.record')}: ${props.name}`} description={t('sub.record.lead')}><FeeForm {...props} onDone={() => setOpen(false)} /></Dialog>
    </>
  );
}

function FeeForm({ salonId, plans, current, onDone }: FeeProps & { onDone: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [key] = useState(() => crypto.randomUUID()); // a repeat of this form counts once
  const { submit, pending, errors } = useSubmit();
  const first = plans.find((p) => p.id === current) ?? plans[0]!;
  const [plan, setPlan] = useState(first);
  const [months, setMonths] = useState('1');
  const [amount, setAmount] = useState(String(first.monthly_price_bdt));
  const suggest = (p: SubscriptionPlan, m: string) => { const n = Number(m); if (Number.isInteger(n) && n > 0) setAmount(String(p.monthly_price_bdt * n)); };
  return (
    <form method="post" noValidate className="grid gap-5" onSubmit={(e) => submit({ method: 'POST', path: '/admin/subscriptions', body: { ...formValues(e), key, salon_id: salonId }, success: t('sub.done'),
      onSuccess: () => { onDone(); router.refresh(); } })}>
      <SelectField label={t('sub.plan')} name="plan_id" value={plan.id} error={errors.plan_id} onChange={(e) => { const p = plans.find((x) => x.id === e.target.value)!; setPlan(p); suggest(p, months); }}>
        {plans.map((p) => <option key={p.id} value={p.id}>{p.name}, {t('sub.month', { price: formatBdt(p.monthly_price_bdt, locale) })}</option>)}
      </SelectField>
      <TextField label={t('sub.months')} name="months" inputMode="numeric" value={months} error={errors.months} onChange={(e) => { setMonths(e.target.value); suggest(plan, e.target.value); }} />
      <TextField label={t('sub.amount')} name="amount" inputMode="decimal" value={amount} error={errors.amount} onChange={(e) => setAmount(e.target.value)} />
      <TextField label={t('pay.note')} name="note" optional maxLength={100} autoComplete="off" error={errors.note} />
      <Button type="submit" pending={pending} className="justify-self-start">{t('sub.record')}</Button>
    </form>
  );
}

export function EndButton({ salonId, name }: { salonId: string; name: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending } = useSubmit();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" aria-label={`${t('sub.end')}: ${name}`} onClick={() => setOpen(true)}>{t('sub.end')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={`${t('sub.end')}: ${name}`} description={t('sub.end.body')}>
        <Button variant="danger" pending={pending} onClick={() => submit({ method: 'DELETE', path: `/admin/subscriptions/${salonId}`, success: t('sub.ended'), onSuccess: () => { setOpen(false); router.refresh(); } })}>{t('sub.end')}</Button>
      </Dialog>
    </>
  );
}
