'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatClock, formatDay, localName } from '@ketedei/business-logic';
import { fieldText } from '@ketedei/i18n';
import type { Service } from '@ketedei/types';
import type { BarberDetail } from '@/services/salons';
import { StrandDialog } from '@/components/strand-dialog';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { SelectField, TextArea, TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

type Common = { salonId: string; services: Service[]; members: { id: string; name: string }[] };
type Props = Common & { barbers: BarberDetail[]; editable: boolean; today: string };

export function BarberManager({ barbers, editable, today, ...common }: Props) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState<{ kind: 'form'; barber?: BarberDetail } | { kind: 'delete'; barber: BarberDetail } | null>(null);
  const change = useSubmit();
  const base = `/salons/${common.salonId}/barbers`;
  const add = <Button onClick={() => setOpen({ kind: 'form' })}><Plus aria-hidden /> {t('brb.add')}</Button>;
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{t('biz.tab.barbers')}</h1>
        {editable && barbers.length > 0 && add}
      </div>
      {!editable && <p className="text-muted">{t('view_only')}</p>}
      {barbers.length === 0 ? <EmptyState title={t('brb.empty.title')} body={t('brb.empty.body')}>{editable && add}</EmptyState> : (
        <ul className="border-t border-line">
          {barbers.map((b) => {
            const does = common.services.filter((s) => b.barber_services.some((x) => x.service_id === s.id));
            const shifts = [...b.barber_shifts].sort((x, y) => x.weekday - y.weekday);
            const off = b.barber_time_off.filter((d) => d.off_on >= today).sort((x, y) => x.off_on.localeCompare(y.off_on));
            return (
              <li key={b.id} className="grid gap-3 border-b border-line py-5">
                <div className="flex items-start gap-3">
                  <div className="mr-auto grid min-w-0 gap-1">
                    <p className="font-heading text-lg font-bold">{b.display_name}{!b.is_active && <span className="ml-2 text-sm font-medium text-muted">{t('svc.hidden')}</span>}</p>
                    {b.bio && <p>{b.bio}</p>}
                    <p className="text-sm text-muted">{does.length ? does.map((s) => localName(s, locale)).join(', ') : t('brb.services.all')}</p>
                    {shifts.length === 0 ? <p className="text-sm text-muted">{t('brb.hours.all')}</p> : (
                      <ul className="grid text-sm text-muted">{shifts.map((s) => <li key={s.id}>{t(`day.${s.weekday}` as 'day.0')}: {formatClock(s.starts_at, locale)} – {formatClock(s.ends_at, locale)}</li>)}</ul>
                    )}
                  </div>
                  {editable && (
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="icon" disabled={change.pending} aria-label={`${t(b.is_active ? 'svc.hide' : 'svc.show')}: ${b.display_name}`} title={t(b.is_active ? 'svc.hide' : 'svc.show')}
                        onClick={() => change.submit({ method: 'PATCH', path: `${base}/${b.id}`, body: { is_active: !b.is_active }, success: t('action.saved') })}>{b.is_active ? <Eye aria-hidden /> : <EyeOff aria-hidden />}</Button>
                      <Button variant="ghost" size="icon" aria-label={`${t('action.edit')}: ${b.display_name}`} title={t('action.edit')} onClick={() => setOpen({ kind: 'form', barber: b })}><Pencil aria-hidden /></Button>
                      <Button variant="ghost" size="icon" aria-label={`${t('action.delete')}: ${b.display_name}`} title={t('action.delete')} onClick={() => setOpen({ kind: 'delete', barber: b })}><Trash2 aria-hidden /></Button>
                    </div>
                  )}
                </div>
                {(editable || off.length > 0) && (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{t('brb.off')}:</span>
                    {off.map((d) => (
                      <span key={d.id} className="inline-flex items-center gap-1 rounded-md bg-sunken py-1 pr-1 pl-2.5">{formatDay(d.off_on, locale, 'short')}
                        {editable && <button type="button" className="grid size-7 place-items-center rounded hover:bg-line" disabled={change.pending} aria-label={t('brb.off.remove', { date: formatDay(d.off_on, locale) })}
                          onClick={() => change.submit({ method: 'DELETE', path: `${base}/${b.id}/time-off`, body: { off_on: d.off_on } })}><X className="size-3.5" aria-hidden /></button>}
                      </span>
                    ))}
                    {editable && (
                      <form method="post" noValidate className="flex items-center gap-2" onSubmit={(e) => { const body = formValues(e); const form = e.currentTarget;
                        change.submit({ method: 'POST', path: `${base}/${b.id}/time-off`, body, success: t('action.saved') }).then(() => form.reset()); }}>
                        <input type="date" name="off_on" min={today} aria-label={`${t('brb.off.add')}: ${b.display_name}`} className="h-9 rounded-md border border-field bg-surface px-2" />
                        <Button type="submit" size="sm" variant="outline" disabled={change.pending}>{t('brb.off.add')}</Button>
                      </form>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={open?.kind === 'form'} onOpenChange={() => setOpen(null)} title={t(open?.barber ? 'brb.edit' : 'brb.add')}>
        <BarberForm {...common} base={base} barber={open?.barber} onDone={() => setOpen(null)} />
      </Dialog>
      {open?.kind === 'delete' && <DeleteBarber path={`${base}/${open.barber.id}`} name={open.barber.display_name} onDone={() => setOpen(null)} />}
    </div>
  );
}

const time = 'h-10 rounded-md border border-field bg-surface px-2 text-sm tabular-nums';
const EMPTY = { on: true, starts_at: '10:00', ends_at: '21:00', break_start: '', break_end: '' };

function BarberForm({ base, barber, services, members, onDone }: Common & { base: string; barber?: BarberDetail; onDone: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [every, setEvery] = useState(!barber || barber.barber_services.length === 0);
  const [always, setAlways] = useState(!barber || barber.barber_shifts.length === 0);
  const [does, setDoes] = useState(() => new Set(barber?.barber_services.map((s) => s.service_id)));
  const [days, setDays] = useState(() => Array.from({ length: 7 }, (_, weekday) => {
    const s = barber?.barber_shifts.find((x) => x.weekday === weekday);
    if (!s) return { weekday, ...EMPTY, on: !barber || barber.barber_shifts.length === 0 };
    return { weekday, on: true, starts_at: s.starts_at.slice(0, 5), ends_at: s.ends_at.slice(0, 5), break_start: s.break_start?.slice(0, 5) ?? '', break_end: s.break_end?.slice(0, 5) ?? '' };
  }));
  const set = (weekday: number, patch: Partial<(typeof days)[number]>) => setDays((all) => all.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));
  const working = days.filter((d) => d.on);
  const [asking, setAsking] = useState<object | null>(null); // the answers waiting for a yes
  const save = (body: object, force: boolean) => submit({ method: barber ? 'PUT' : 'POST', path: barber ? `${base}/${barber.id}` : base, body: { ...body, force }, success: t('action.saved'),
    onSuccess: () => { onDone(); router.refresh(); }, onError: (code) => { if (code === 'would_strand') setAsking(body); return code === 'would_strand'; } });
  const check = 'flex items-center gap-3 font-medium';

  return (
    <form method="post" noValidate className="grid gap-5" onSubmit={(e) => {
      const { display_name, bio, profile_id } = formValues(e);
      const body = {
        display_name, bio, profile_id: profile_id || null,
        service_ids: every ? [] : [...does],
        shifts: always ? [] : working.map(({ on: _on, ...d }) => ({ ...d, break_start: d.break_start || null, break_end: d.break_end || null })),
      };
      save(body, false);
    }}>
      <TextField label={t('brb.name')} name="display_name" defaultValue={barber?.display_name} error={errors.display_name} />
      <TextArea label={t('brb.bio')} name="bio" optional rows={2} defaultValue={barber?.bio ?? ''} error={errors.bio} />
      <SelectField label={t('brb.account')} name="profile_id" defaultValue={barber?.profile_id ?? ''} hint={t('brb.account.hint')} error={errors.profile_id}>
        <option value="">{t('brb.account.none')}</option>
        {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </SelectField>
      <fieldset className="grid gap-3 border-t border-line pt-4">
        <legend className="sr-only">{t('brb.services')}</legend>
        <label className={check}><input type="checkbox" className="size-5 accent-gold" checked={every} onChange={(e) => setEvery(e.target.checked)} /> {t('brb.services.all')}</label>
        {!every && <div className="grid gap-2 pl-8 sm:grid-cols-2">{services.map((s) => (
          <label key={s.id} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-gold" checked={does.has(s.id)}
            onChange={(e) => setDoes((all) => { const next = new Set(all); if (e.target.checked) next.add(s.id); else next.delete(s.id); return next; })} /> {localName(s, locale)}</label>
        ))}</div>}
      </fieldset>
      <fieldset className="grid gap-3 border-t border-line pt-4">
        <legend className="sr-only">{t('biz.tab.hours')}</legend>
        <label className={check}><input type="checkbox" className="size-5 accent-gold" checked={always} onChange={(e) => setAlways(e.target.checked)} /> {t('brb.hours.all')}</label>
        {!always && days.map((d) => {
          const name = t(`day.${d.weekday}` as 'day.0');
          const at = working.indexOf(d);
          const error = at < 0 ? undefined : errors[`shifts.${at}.ends_at`] ?? errors[`shifts.${at}.break_end`] ?? errors[`shifts.${at}.starts_at`] ?? errors[`shifts.${at}.break_start`];
          return (
            <div key={d.weekday} className="grid gap-2 border-t border-line pt-3">
              <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-gold" checked={d.on} aria-label={`${name}: ${t('brb.works')}`} onChange={(e) => set(d.weekday, { on: e.target.checked })} /> {name}</label>
              {d.on && (
                <div className="grid gap-2 pl-6 text-sm">
                  {([['brb.works', 'starts_at', 'ends_at'], ['brb.break', 'break_start', 'break_end']] as const).map(([label, from, to]) => (
                    <div key={label} className="flex flex-wrap items-center gap-2">
                      <span className="w-24 text-muted">{t(label)}</span>
                      <input type="time" className={time} value={d[from]} aria-label={`${name}, ${t(label)}: ${t('f.opens')}`} onChange={(e) => set(d.weekday, { [from]: e.target.value })} />
                      <span aria-hidden>–</span>
                      <input type="time" className={time} value={d[to]} aria-label={`${name}, ${t(label)}: ${t('f.closes')}`} onChange={(e) => set(d.weekday, { [to]: e.target.value })} />
                    </div>
                  ))}
                  {error && <p className="text-danger">{fieldText(t, error)}</p>}
                </div>
              )}
            </div>
          );
        })}
      </fieldset>
      <StrandDialog open={asking !== null} pending={pending} onClose={() => setAsking(null)} onForce={() => { if (asking) save(asking, true); }} />
      <div className="flex gap-3">
        <Button type="submit" pending={pending} disabled={(!every && does.size === 0) || (!always && working.length === 0)}>{t(barber ? 'action.save' : 'brb.add')}</Button>
        <Button variant="ghost" onClick={onDone}>{t('action.cancel')}</Button>
      </div>
    </form>
  );
}

function DeleteBarber({ path, name, onDone }: { path: string; name: string; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending } = useSubmit();
  return (
    <Dialog open onOpenChange={onDone} title={t('brb.delete.title', { name })} description={t('brb.delete.body')}>
      <div className="flex gap-3">
        <Button variant="danger" pending={pending} onClick={() => submit({ method: 'DELETE', path, success: t('action.saved'), onSuccess: () => { onDone(); router.refresh(); } })}>{t('action.delete')}</Button>
        <Button variant="ghost" onClick={onDone}>{t('action.cancel')}</Button>
      </div>
    </Dialog>
  );
}
