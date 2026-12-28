'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatDay, formatTime } from '@ketedei/business-logic';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useI18n } from '@/components/i18n-provider';
import { useSubmit } from '@/hooks/use-submit';

type Props = { id: string; canMove: boolean; move: { days: string[]; date: string; slots: string[] } | null };

export function BookingActions({ id, canMove, move }: Props) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { submit, pending } = useSubmit();
  const [cancelling, setCancelling] = useState(false);
  const page = `/bookings/${id}`;
  return (
    <section className="grid gap-6 border-t border-line pt-6">
      {move ? (
        <div className="grid gap-4">
          <h2 className="text-xl">{t('bk.move')}</h2>
          <label className="grid max-w-xs gap-1.5 text-sm font-medium">{t('day.pick')}
            <select className="h-11 rounded-md border border-field bg-surface px-3 text-base" value={move.date} onChange={(e) => router.replace(`${page}?move=${e.target.value}`, { scroll: false })}>
              {move.days.map((d) => <option key={d} value={d}>{formatDay(d, locale)}</option>)}
            </select>
          </label>
          {move.slots.length === 0 ? <p className="text-muted">{t('book.no_slots')}</p> : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {move.slots.map((s) => <li key={s}><Button variant="outline" className="w-full px-1 tabular-nums" disabled={pending} onClick={() =>
                submit({ method: 'POST', path: `${page}/reschedule`, body: { date: move.date, starts_at: s }, success: t('bk.moved'),
                  onSuccess: () => { router.replace(page); router.refresh(); }, onError: () => router.refresh() })}>{formatTime(s, locale)}</Button></li>)}
            </ul>
          )}
          <Link href={page} className={buttonVariants({ variant: 'ghost', className: 'justify-self-start' })}>{t('action.cancel')}</Link>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {canMove && <Link href={`${page}?move=1`} scroll={false} className={buttonVariants({ variant: 'outline' })}>{t('bk.move')}</Link>}
          <Button variant="danger" onClick={() => setCancelling(true)}>{t('bk.cancel')}</Button>
        </div>
      )}
      <Dialog open={cancelling} onOpenChange={setCancelling} title={t('bk.cancel.title')} description={t('bk.cancel.body')}>
        <div className="flex gap-3">
          <Button variant="danger" pending={pending} onClick={() => submit({ method: 'POST', path: `${page}/cancel`, body: {}, success: t('bk.cancelled'),
            onSuccess: () => { setCancelling(false); router.refresh(); }, onError: () => { setCancelling(false); router.refresh(); } })}>{t('bk.cancel')}</Button>
          <Button variant="ghost" onClick={() => setCancelling(false)}>{t('bk.cancel.keep')}</Button>
        </div>
      </Dialog>
    </section>
  );
}
