'use client';

import { useRouter } from 'next/navigation';
import type { Locale } from '@ketedei/types';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { formValues, useSubmit } from '@/hooks/use-submit';

/** Asks for the missing number here, so the booking choices are not lost on the way to the account page. */
export function PhoneForm({ fullName, locale, reason }: { fullName: string; locale: Locale; reason: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid max-w-md gap-4" onSubmit={(e) =>
      submit({ method: 'PATCH', path: '/me', body: { ...formValues(e), full_name: fullName, locale }, success: t('action.saved'), onSuccess: () => router.refresh() })}>
      <p>{reason}</p>
      <TextField label={t('f.phone')} name="phone" type="tel" autoComplete="tel" hint={t('f.phone.hint')} error={errors.phone} />
      <Button type="submit" pending={pending} className="justify-self-start">{t('book.phone.save')}</Button>
    </form>
  );
}
