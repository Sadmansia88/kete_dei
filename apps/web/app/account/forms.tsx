'use client';

import { useRouter } from 'next/navigation';
import type { Locale } from '@ketedei/types';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function ProfileForm({ email, fullName, phone, locale }: { email: string; fullName: string; phone: string; locale: Locale }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit<{ locale: Locale }>();
  return (
    <form method="post" noValidate className="grid gap-5" onSubmit={(e) =>
      submit({ method: 'PATCH', path: '/me', body: formValues(e), success: t('action.saved'), onSuccess: (saved) => {
        document.cookie = `locale=${saved.locale}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      } })}>
      <TextField label={t('f.email')} type="email" value={email} disabled readOnly />
      <TextField label={t('f.full_name')} name="full_name" defaultValue={fullName} autoComplete="name" error={errors.full_name} />
      <TextField label={t('f.phone')} name="phone" type="tel" defaultValue={phone} autoComplete="tel" hint={t('f.phone.hint')} error={errors.phone} />
      <SelectField label={t('f.language')} name="locale" defaultValue={locale} error={errors.locale}>
        <option value="en">English</option>
        <option value="bn">বাংলা</option>
      </SelectField>
      <Button type="submit" pending={pending} className="justify-self-start">{t('action.save')}</Button>
    </form>
  );
}

export function AcceptInvitation({ id }: { id: string }) {
  const { t } = useI18n();
  const { submit, pending } = useSubmit();
  return (
    <Button size="sm" pending={pending} onClick={() =>
      submit({ method: 'POST', path: `/invitations/${id}/accept`, success: t('account.invite.accepted') })}>
      {t('account.invite.accept')}
    </Button>
  );
}
