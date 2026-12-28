'use client';

import type { District, Salon } from '@ketedei/types';
import { SalonIdentityFields, SalonPlaceFields } from '@/components/salon-fields';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function SalonProfileForm({ salon, districts, editable }: { salon: Salon; districts: District[]; editable: boolean }) {
  const { t } = useI18n();
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid gap-6" onSubmit={(e) =>
      submit({ method: 'PATCH', path: `/salons/${salon.id}`, body: formValues(e), success: t('action.saved') })}>
      <h1 className="text-3xl">{t('biz.tab.profile')}</h1>
      {!editable && <p className="text-muted">{t('view_only')}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <SalonIdentityFields errors={errors} salon={salon} disabled={!editable} />
        <SalonPlaceFields errors={errors} salon={salon} disabled={!editable} districts={districts} />
      </div>
      {editable && <Button type="submit" pending={pending} className="justify-self-start">{t('action.save')}</Button>}
    </form>
  );
}

export function VerificationForm({ salonId, contact_name, trade_license_no }: { salonId: string; contact_name: string; trade_license_no: string | null }) {
  const { t } = useI18n();
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid gap-6 border-t border-line pt-8" onSubmit={(e) =>
      submit({ method: 'PATCH', path: `/salons/${salonId}/verification`, body: formValues(e), success: t('action.saved') })}>
      <h2 className="text-2xl">{t('biz.new.section.verify')}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label={t('f.contact')} name="contact_name" defaultValue={contact_name} error={errors.contact_name} />
        <TextField label={t('f.license')} name="trade_license_no" optional hint={t('f.license.hint')} defaultValue={trade_license_no ?? ''} error={errors.trade_license_no} />
      </div>
      <Button type="submit" pending={pending} className="justify-self-start">{t('action.save')}</Button>
    </form>
  );
}
