'use client';

import { useState } from 'react';
import { formatDay } from '@ketedei/business-logic';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

type Closure = { id: string; closed_on: string; reason: string | null };

export function Holidays({ salonId, closures, today, editable }: { salonId: string; closures: Closure[]; today: string; editable: boolean }) {
  const { t, locale } = useI18n();
  const { submit, pending, errors } = useSubmit();
  const base = `/salons/${salonId}/closures`;
  return (
    <section className="grid gap-5">
      <h2 className="border-b border-line pb-3 text-2xl">{t('hol.title')}</h2>
      {closures.length === 0 ? <p className="text-muted">{t('hol.empty')}</p> : (
        <ul>{closures.map((c) => (
          <li key={c.id} className="flex items-center gap-3 border-b border-line py-2">
            <p className="mr-auto"><span className="font-medium">{formatDay(c.closed_on, locale)}</span>{c.reason && <span className="text-muted"> · {c.reason}</span>}</p>
            {editable && <Button variant="ghost" size="sm" disabled={pending} aria-label={t('hol.remove', { date: formatDay(c.closed_on, locale) })} onClick={() => submit({ method: 'DELETE', path: `${base}/${c.id}` })}>{t('team.remove')}</Button>}
          </li>
        ))}</ul>
      )}
      {editable && (
        <form method="post" noValidate className="grid items-start gap-4 sm:grid-cols-[1fr_1.5fr]" onSubmit={(e) => { const form = e.currentTarget; const body = formValues(e);
          submit({ method: 'POST', path: base, body, success: t('action.saved') }).then(() => form.reset()); }}>
          <TextField label={t('day.pick')} name="closed_on" type="date" min={today} error={errors.closed_on} />
          <TextField label={t('hol.reason')} name="reason" optional error={errors.reason} />
          <Button type="submit" variant="outline" pending={pending} className="justify-self-start">{t('hol.add')}</Button>
        </form>
      )}
    </section>
  );
}

export function AppointmentSettings({ salonId, auto }: { salonId: string; auto: boolean }) {
  const { t } = useI18n();
  const { submit, pending } = useSubmit();
  const [on, setOn] = useState(auto); // answers the click at once, and steps back if saving fails
  const change = (next: boolean) => {
    setOn(next);
    submit({ method: 'PATCH', path: `/salons/${salonId}/settings`, body: { auto_confirm_appointments: next }, success: t('action.saved'), onError: () => setOn(!next) });
  };
  return (
    <section className="grid gap-4">
      <h2 className="border-b border-line pb-3 text-2xl">{t('set.confirm.title')}</h2>
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-0.5 size-5 accent-gold" checked={on} disabled={pending} onChange={(e) => change(e.target.checked)} />
        <span><span className="block font-medium">{t('set.confirm.auto')}</span><span className="text-sm text-muted">{t('set.confirm.hint')}</span></span>
      </label>
    </section>
  );
}
