'use client';

import { useRouter } from 'next/navigation';
import type { District, Salon } from '@ketedei/types';
import { SalonIdentityFields, SalonPlaceFields } from '@/components/salon-fields';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <fieldset className="grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
    <legend className="float-left mb-1 font-heading text-xl font-bold sm:col-span-2">{title}</legend>
    {children}
  </fieldset>
);

export function RegisterSalonForm({ districts, contactName }: { districts: District[]; contactName: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit<Salon>();
  return (
    <form method="post" noValidate className="grid gap-10" onSubmit={(e) =>
      submit({ method: 'POST', path: '/salons', body: formValues(e), success: t('biz.new.done'), onSuccess: (s) => router.push(`/business/${s.id}`) })}>
      <Section title={t('biz.new.section.salon')}><SalonIdentityFields errors={errors} /></Section>
      <Section title={t('biz.new.section.place')}><SalonPlaceFields errors={errors} districts={districts} /></Section>
      <Section title={t('biz.new.section.verify')}>
        <TextField label={t('f.contact')} name="contact_name" defaultValue={contactName} error={errors.contact_name} />
        <TextField label={t('f.license')} name="trade_license_no" optional hint={t('f.license.hint')} error={errors.trade_license_no} />
      </Section>
      <Button type="submit" pending={pending} className="justify-self-start">{t('biz.new.submit')}</Button>
    </form>
  );
}
