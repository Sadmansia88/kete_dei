'use client';

import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

export default function UpdatePasswordPage() {
  const { t } = useI18n();
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid gap-5" onSubmit={(e) =>
      submit({ method: 'POST', path: '/auth/update-password', body: formValues(e), success: t('auth.update.done'),
        onSuccess: () => window.location.assign('/account') })}>
      <h1 className="text-4xl">{t('auth.update.title')}</h1>
      <TextField label={t('f.password')} name="password" type="password" autoComplete="new-password" hint={t('f.password.hint')} error={errors.password} />
      <Button type="submit" pending={pending}>{t('auth.update.submit')}</Button>
    </form>
  );
}
