'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Megaphone, Pause, Play } from 'lucide-react';
import type { StaffStep } from '@ketedei/business-logic';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { TextArea } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function StaffActions({ id, name, steps }: { id: string; name: string; steps: StaffStep[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [cancelling, setCancelling] = useState(false);
  if (steps.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {steps.map((step) => {
        const main = step === 'confirmed' || step === 'in_service' || step === 'completed' || step === 'returned';
        return (
          <Button key={step} size="sm" variant={main ? 'primary' : 'outline'} disabled={pending} aria-label={`${t(`desk.${step}`)}: ${name}`}
            onClick={() => (step === 'cancelled' ? setCancelling(true) : submit({ method: 'POST', path: `/bookings/${id}/status`, body: { status: step === 'returned' ? 'confirmed' : step }, onError: () => { router.refresh(); } }))}>
            {t(`desk.${step}`)}
          </Button>
        );
      })}
      <Dialog open={cancelling} onOpenChange={setCancelling} title={t('bk.cancel.title')} description={t('desk.reason.lead')}>
        <form method="post" noValidate className="grid gap-5" onSubmit={(e) => submit({ method: 'POST', path: `/bookings/${id}/cancel`, body: formValues(e), success: t('bk.cancelled'),
          onSuccess: () => { setCancelling(false); router.refresh(); } })}>
          <TextArea label={t('f.reason')} name="reason" optional rows={3} error={errors.reason} />
          <Button type="submit" variant="danger" pending={pending} className="justify-self-start">{t('bk.cancel')}</Button>
        </form>
      </Dialog>
    </div>
  );
}

export function CallButton({ barberId, chair, again }: { barberId: string; chair: string; again: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending } = useSubmit();
  const label = t(again ? 'desk.recall' : 'desk.call');
  return (
    <Button size="sm" variant={again ? 'outline' : 'primary'} pending={pending} aria-label={`${label}: ${chair}`}
      onClick={() => submit({ method: 'POST', path: `/barbers/${barberId}/call`, onError: () => { router.refresh(); } })}>
      {!pending && <Megaphone aria-hidden />} {label}
    </Button>
  );
}

export function PauseButton({ barberId, name, paused }: { barberId: string; name: string; paused: boolean }) {
  const { t } = useI18n();
  const { submit, pending } = useSubmit();
  return (
    <>
      {paused && <span className="text-sm font-semibold text-danger">{t('desk.paused')}</span>}
      <Button variant="outline" size="sm" pending={pending} aria-label={`${t(paused ? 'desk.resume' : 'desk.pause')}: ${name}`}
        onClick={() => submit({ method: 'POST', path: `/barbers/${barberId}/queue`, body: { paused: !paused } })}>
        {!pending && (paused ? <Play aria-hidden /> : <Pause aria-hidden />)} {t(paused ? 'desk.resume' : 'desk.pause')}
      </Button>
    </>
  );
}
