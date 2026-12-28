'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextField } from '@/components/ui/field';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function PayButton({ bookingId, name, amount }: { bookingId: string; name: string; amount: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="gold" className="justify-self-start sm:justify-self-end" aria-label={`${t('pay.title')}: ${name}`} onClick={() => setOpen(true)}>{t('pay.title')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={`${t('pay.title')}: ${name}`} description={t('pay.lead')}>
        <form method="post" noValidate className="grid gap-5" onSubmit={(e) => submit({ method: 'POST', path: `/bookings/${bookingId}/payment`, body: formValues(e), success: t('pay.done'),
          onSuccess: () => { setOpen(false); router.refresh(); } })}>
          <TextField label={t('pay.amount')} name="amount" inputMode="decimal" defaultValue={String(amount)} error={errors.amount} />
          <SelectField label={t('pay.method')} name="method" error={errors.method}>
            <option value="cash">{t('pay.cash')}</option>
            <option value="mobile">{t('pay.mobile')}</option>
          </SelectField>
          <TextField label={t('pay.note')} name="note" optional maxLength={100} autoComplete="off" error={errors.note} />
          <Button type="submit" pending={pending} className="justify-self-start">{t('pay.title')}</Button>
        </form>
      </Dialog>
    </>
  );
}

export function VoidButton({ paymentId, name }: { paymentId: string; name: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending } = useSubmit();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="justify-self-start max-sm:-ml-3 sm:justify-self-end" aria-label={`${t('pay.void')}: ${name}`} onClick={() => setOpen(true)}>{t('pay.void')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={t('pay.void.title')} description={t('pay.void.body')}>
        <Button variant="danger" pending={pending} onClick={() => submit({ method: 'POST', path: `/payments/${paymentId}/void`, success: t('pay.voided'),
          onSuccess: () => { setOpen(false); router.refresh(); } })}>{t('pay.void')}</Button>
      </Dialog>
    </>
  );
}
