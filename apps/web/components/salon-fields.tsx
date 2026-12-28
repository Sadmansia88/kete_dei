'use client';

import { localName } from '@ketedei/business-logic';
import type { District, Salon } from '@ketedei/types';
import { SelectField, TextArea, TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';

type Props = { errors: Record<string, string>; salon?: Salon; disabled?: boolean };

export function SalonIdentityFields({ errors, salon, disabled }: Props) {
  const { t } = useI18n();
  return (
    <>
      <TextField label={t('f.salon_name')} name="name" defaultValue={salon?.name} disabled={disabled} error={errors.name} />
      <TextField label={t('f.salon_name_bn')} name="name_bn" lang="bn" optional defaultValue={salon?.name_bn ?? ''} disabled={disabled} error={errors.name_bn} />
      <TextField label={t('f.salon_phone')} name="phone" type="tel" hint={t('f.phone.hint')}
        defaultValue={salon?.phone.replace('+88', '')} disabled={disabled} error={errors.phone} />
      <SelectField label={t('f.audience')} name="audience" defaultValue={salon?.audience ?? 'unisex'} disabled={disabled} error={errors.audience}>
        {(['men', 'women', 'unisex'] as const).map((a) => <option key={a} value={a}>{t(`audience.${a}`)}</option>)}
      </SelectField>
      <TextArea label={t('f.description')} name="description" optional className="sm:col-span-2"
        defaultValue={salon?.description ?? ''} disabled={disabled} error={errors.description} />
    </>
  );
}

export function SalonPlaceFields({ errors, salon, disabled, districts }: Props & { districts: District[] }) {
  const { t, locale } = useI18n();
  return (
    <>
      <SelectField label={t('f.district')} name="district_id" defaultValue={salon?.district_id ?? ''} disabled={disabled} error={errors.district_id}>
        <option value="" disabled>{t('f.district.pick')}</option>
        {districts.map((d) => <option key={d.id} value={d.id}>{localName(d, locale)}</option>)}
      </SelectField>
      <TextField label={t('f.area')} name="area" defaultValue={salon?.area} disabled={disabled} error={errors.area} />
      <TextField label={t('f.address')} name="address_line" className="sm:col-span-2" defaultValue={salon?.address_line} disabled={disabled} error={errors.address_line} />
    </>
  );
}
