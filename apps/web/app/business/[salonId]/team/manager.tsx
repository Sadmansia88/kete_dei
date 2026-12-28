'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SalonRole } from '@ketedei/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

type Member = { id: string; role: SalonRole; profile: { full_name: string } | null };
type Props = { salonId: string; selfId: string; members: Member[]; invitations: { id: string; email: string; role: SalonRole }[]; editable: boolean };
const STAFF = ['manager', 'receptionist', 'barber'] as const;

export function TeamManager({ salonId, selfId, members, invitations, editable }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const invite = useSubmit();
  const change = useSubmit();
  const [role, setRole] = useState<(typeof STAFF)[number]>('barber');
  const [removing, setRemoving] = useState<Member | null>(null);
  const base = `/salons/${salonId}`;

  return (
    <div className="grid gap-10">
      <div className="grid gap-1">
        <h1 className="text-3xl">{t('biz.tab.team')}</h1>
        <p className="max-w-[60ch] text-muted">{t(editable ? 'team.lead' : 'team.owner_only')}</p>
      </div>
      {editable && (
        <form method="post" ref={form} noValidate className="grid items-start gap-5 sm:grid-cols-[1.4fr_1fr]" onSubmit={(e) =>
          invite.submit({ method: 'POST', path: `${base}/invitations`, body: formValues(e), success: t('team.invited'),
            onSuccess: () => { form.current?.reset(); router.refresh(); } })}>
          <TextField label={t('f.email')} name="email" type="email" autoComplete="off" error={invite.errors.email} />
          <SelectField label={t('f.role')} name="role" value={role} onChange={(e) => setRole(e.target.value as typeof role)} hint={t(`role.${role}.hint`)} error={invite.errors.role}>
            {STAFF.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
          </SelectField>
          <Button type="submit" pending={invite.pending} className="justify-self-start">{t('team.invite')}</Button>
        </form>
      )}
      {invitations.length > 0 && editable && (
        <section>
          <h2 className="border-b border-line pb-3 text-xl">{t('team.pending')}</h2>
          {invitations.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
              <p className="mr-auto break-all">{i.email} <span className="text-sm text-muted">· {t(`role.${i.role}`)}</span></p>
              <Button variant="ghost" size="sm" disabled={change.pending} aria-label={`${t('team.withdraw')}: ${i.email}`}
                onClick={() => change.submit({ method: 'DELETE', path: `${base}/invitations/${i.id}`, success: t('action.saved') })}>{t('team.withdraw')}</Button>
            </div>
          ))}
        </section>
      )}
      <section>
        <h2 className="border-b border-line pb-3 text-xl">{t('team.members')}</h2>
        {members.map((m) => {
          const name = m.profile?.full_name ?? t(`role.${m.role}`);
          return (
            <div key={m.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
              <p className="mr-auto font-medium">{name} {m.id === selfId && <span className="text-sm text-muted">({t('team.you')})</span>}</p>
              {editable && m.role !== 'owner' ? (
                <>
                  <select aria-label={`${t('f.role')}: ${name}`} className="h-9 rounded-md border border-field bg-surface px-2 text-sm" value={m.role} disabled={change.pending}
                    onChange={(e) => change.submit({ method: 'PATCH', path: `${base}/members/${m.id}`, body: { role: e.target.value }, success: t('action.saved') })}>
                    {STAFF.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                  </select>
                  <Button variant="ghost" size="sm" onClick={() => setRemoving(m)} aria-label={`${t('team.remove')}: ${name}`}>{t('team.remove')}</Button>
                </>
              ) : <span className="text-sm text-muted">{t(`role.${m.role}`)}</span>}
            </div>
          );
        })}
      </section>
      {removing && (
        <Dialog open onOpenChange={() => setRemoving(null)} title={t('team.remove.title', { name: removing.profile?.full_name ?? '' })} description={t('team.remove.body')}>
          <div className="flex gap-3">
            <Button variant="danger" pending={change.pending} onClick={() => change.submit({ method: 'DELETE', path: `${base}/members/${removing.id}`, success: t('team.removed'),
              onSuccess: () => { setRemoving(null); router.refresh(); } })}>{t('team.remove')}</Button>
            <Button variant="ghost" onClick={() => setRemoving(null)}>{t('action.cancel')}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
