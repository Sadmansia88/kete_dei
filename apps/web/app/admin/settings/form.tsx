'use client';

import type { PlatformSettings } from '@ketedei/types';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { TextArea, TextField } from '@/components/ui/field';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function SettingsForm({ settings: s }: { settings: PlatformSettings }) {
  const { t } = useI18n();
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid gap-6" onSubmit={(e) => {
      const { registrations_open, ...rest } = formValues(e);
      submit({ method: 'PUT', path: '/admin/settings', body: { ...rest, registrations_open: registrations_open === 'on' }, success: t('action.saved') });
    }}>
      <label className="flex items-center gap-3 font-medium"><input type="checkbox" name="registrations_open" defaultChecked={s.registrations_open} className="size-5 accent-gold" /> {t('set.registrations')}</label>
      <TextField label={t('set.phone')} name="support_phone" type="tel" optional defaultValue={s.support_phone ?? ''} hint={t('set.support.lead')} error={errors.support_phone} />
      <TextField label={t('set.email')} name="support_email" type="email" optional defaultValue={s.support_email ?? ''} hint={t('set.support.lead')} error={errors.support_email} />
      <TextArea label={t('set.notice')} name="notice" optional rows={2} maxLength={200} defaultValue={s.notice ?? ''} error={errors.notice} />
      <TextArea label={t('set.notice_bn')} name="notice_bn" optional rows={2} maxLength={200} defaultValue={s.notice_bn ?? ''} error={errors.notice_bn} />
      <Button type="submit" pending={pending} className="justify-self-start">{t('action.save')}</Button>
    </form>
  );
}
