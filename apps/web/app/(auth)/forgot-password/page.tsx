'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const { submit, pending, errors } = useSubmit();
  const [sent, setSent] = useState(false);
  return (
    <>
      <h1 className="text-4xl">{t('auth.forgot.title')}</h1>
      {sent ? <p role="status" className="text-lg">{t('auth.forgot.sent')}</p> : (
        <form method="post" noValidate className="grid gap-5" onSubmit={(e) =>
          submit({ method: 'POST', path: '/auth/forgot-password', body: formValues(e), onSuccess: () => setSent(true) })}>
          <p className="text-muted">{t('auth.forgot.lead')}</p>
          <TextField label={t('f.email')} name="email" type="email" autoComplete="email" error={errors.email} />
          <Button type="submit" pending={pending}>{t('auth.forgot.submit')}</Button>
        </form>
      )}
    </>
  );
}
