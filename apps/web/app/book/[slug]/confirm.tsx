'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

type Draft = { salon_id: string; service_ids: string[]; barber_id: string | null; mode: 'live_serial' | 'appointment'; date: string | null; starts_at: string | null };

export function ConfirmBooking({ name, booking, retryHref }: { name: string; booking: Draft; retryHref: string }) {
  const { t } = useI18n();
  const router = useRouter();
  // One key per visit to this screen: pressing twice, or retrying after a dropped connection, still books once.
  const [key] = useState(() => crypto.randomUUID());
  const { submit, pending, errors } = useSubmit<{ id: string }>();
  return (
    <form method="post" noValidate className="grid gap-5" onSubmit={(e) =>
      submit({ method: 'POST', path: '/bookings', body: { ...booking, ...formValues(e), key }, onSuccess: ({ id }) => router.push(`/bookings/${id}`),
        onError: (code) => { if (code === 'slot_taken' || code === 'serial_unavailable') router.push(retryHref); } })}>
      <TextField label={t('book.guest')} name="guest_name" defaultValue={name} hint={t('book.guest.hint')} error={errors.guest_name} />
      <Button type="submit" variant="gold" pending={pending} className="justify-self-start">{t('book.confirm')}</Button>
    </form>
  );
}
