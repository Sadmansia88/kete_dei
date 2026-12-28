'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function LoginForm({ next, registerHref }: { next: string; registerHref: string }) {
  const { t } = useI18n();
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid gap-5" onSubmit={(e) =>
      submit({ method: 'POST', path: '/auth/sign-in', body: formValues(e), onSuccess: () => window.location.assign(next) })}>
      <TextField label={t('f.email')} name="email" type="email" autoComplete="email" error={errors.email} />
      <TextField label={t('f.password')} name="password" type="password" autoComplete="current-password" error={errors.password} />
      <Button type="submit" pending={pending}>{t('auth.signin.title')}</Button>
      <p className="flex flex-wrap justify-between gap-2 text-sm">
        <Link className="underline" href="/forgot-password">{t('auth.forgot')}</Link>
        <span>{t('auth.signin.alt')} <Link className="font-semibold underline" href={registerHref}>{t('nav.signup')}</Link></span>
      </p>
      <p className="text-sm text-muted">{t('auth.recorded')}</p>
    </form>
  );
}
