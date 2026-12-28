'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';
import type { SignInAs } from '@/lib/utils';

export function RegisterForm({ next, as, loginHref, children }: { next: string; as: SignInAs; loginHref: string; children: React.ReactNode }) {
  const { t, locale } = useI18n();
  const { submit, pending, errors } = useSubmit<{ confirmed: boolean }>();
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <div role="status" className="grid gap-3">
        <h1 className="text-4xl">{t('auth.check.title')}</h1>
        <p className="text-lg text-muted">{t('auth.check.body', { email: sentTo })}</p>
      </div>
    );
  }
  return (
    <>
      <div className="grid gap-2">
        <h1 className="text-4xl">{t('auth.signup.title')}</h1>
        <p className="text-muted">{t('auth.signup.lead')}</p>
      </div>
      {children}
      <form method="post" noValidate className="grid gap-5" onSubmit={(e) => {
        const body = { ...formValues(e), locale, as } as Record<string, string>;
        submit({ method: 'POST', path: '/auth/sign-up', body,
          onSuccess: ({ confirmed }) => (confirmed ? window.location.assign(next) : setSentTo(body.email!)) });
      }}>
        <TextField label={t('f.full_name')} name="full_name" autoComplete="name" error={errors.full_name} />
        <TextField label={t('f.email')} name="email" type="email" autoComplete="email" error={errors.email} />
        <TextField label={t('f.phone')} name="phone" type="tel" autoComplete="tel" hint={t('f.phone.hint')} error={errors.phone} />
        <TextField label={t('f.password')} name="password" type="password" autoComplete="new-password" hint={t('f.password.hint')} error={errors.password} />
        <Button type="submit" pending={pending}>{t('nav.signup')}</Button>
        <p className="text-sm">{t('auth.signup.alt')} <Link className="font-semibold underline" href={loginHref}>{t('nav.signin')}</Link></p>
        <p className="text-sm text-muted">{t('auth.recorded')}</p>
      </form>
    </>
  );
}
