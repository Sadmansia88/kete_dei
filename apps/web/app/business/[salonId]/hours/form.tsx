'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { closesNextDay } from '@ketedei/business-logic';
import type { BusinessHour } from '@ketedei/types';
import { fieldText } from '@ketedei/i18n';
import { StrandDialog } from '@/components/strand-dialog';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { useSubmit } from '@/hooks/use-submit';

export function HoursForm({ salonId, hours, editable }: { salonId: string; hours: BusinessHour[]; editable: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [asking, setAsking] = useState(false);
  const save = (force: boolean) => submit({ method: 'PUT', path: `/salons/${salonId}/hours`, body: { hours: days, force }, success: t('action.saved'),
    onSuccess: () => { setAsking(false); router.refresh(); }, onError: (code) => { if (code === 'would_strand') setAsking(true); return code === 'would_strand'; } });
  const [days, setDays] = useState(() => hours.map((h) => ({
    weekday: h.weekday, is_closed: h.is_closed, opens_at: h.opens_at?.slice(0, 5) ?? '10:00', closes_at: h.closes_at?.slice(0, 5) ?? '21:00' })));
  const change = (weekday: number, patch: Partial<(typeof days)[number]>) =>
    setDays((all) => all.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));
  const time = 'h-11 rounded-md border border-field bg-surface px-3 tabular-nums disabled:bg-sunken disabled:text-muted';

  return (
    <form method="post" className="grid gap-6" onSubmit={(e) => {
      e.preventDefault();
      save(false);
    }}>
      <div className="grid gap-1">
        <h1 className="text-3xl">{t('biz.tab.hours')}</h1>
        <p className="text-muted">{editable ? `${t('hours.lead')} ${t('hours.night')}` : t('view_only')}</p>
      </div>
      <fieldset disabled={!editable} className="border-t border-line">
        {days.map((d, i) => {
          const name = t(`day.${d.weekday}` as 'day.0');
          const error = errors[`hours.${i}.closes_at`] ?? errors[`hours.${i}.opens_at`];
          return (
            <div key={d.weekday} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-3">
              <label className="flex w-40 items-center gap-3 font-medium">
                <input type="checkbox" className="size-5 accent-gold" checked={!d.is_closed} aria-label={`${name}: ${t('hours.open')}`}
                  onChange={(e) => change(d.weekday, { is_closed: !e.target.checked })} />
                {name}
              </label>
              {d.is_closed ? <span className="flex h-11 items-center text-muted">{t('day.closed')}</span> : (
                <div className="flex items-center gap-2">
                  <input type="time" className={time} value={d.opens_at} aria-label={`${name}: ${t('f.opens')}`} onChange={(e) => change(d.weekday, { opens_at: e.target.value })} />
                  <span aria-hidden>–</span>
                  <input type="time" className={time} value={d.closes_at} aria-label={`${name}: ${t('f.closes')}`} aria-invalid={error ? true : undefined}
                    onChange={(e) => change(d.weekday, { closes_at: e.target.value })} />
                </div>
              )}
              {!d.is_closed && closesNextDay(d.opens_at, d.closes_at) && <span className="text-sm font-medium text-gold-ink">{t('salon.next_day')}</span>}
              {error && <p className="w-full text-sm text-danger">{fieldText(t, error)}</p>}
            </div>
          );
        })}
      </fieldset>
      <StrandDialog open={asking} pending={pending} onClose={() => setAsking(false)} onForce={() => save(true)} />
      {editable && <Button type="submit" pending={pending} className="justify-self-start">{t('action.save')}</Button>}
    </form>
  );
}
