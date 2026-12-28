'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { formatBdt, localName } from '@ketedei/business-logic';
import { fieldText } from '@ketedei/i18n';
import type { Service } from '@ketedei/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextField } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

type Props = { salonId: string; services: Pick<Service, 'id' | 'name' | 'name_bn' | 'price_bdt'>[]; barbers: { id: string; display_name: string }[]; anyBarber: boolean };

export function WalkInButton(props: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="gold" onClick={() => setOpen(true)}><UserPlus aria-hidden /> {t('walk.add')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={t('walk.title')} description={t('walk.lead')}><WalkInForm {...props} onDone={() => setOpen(false)} /></Dialog>
    </>
  );
}

function WalkInForm({ salonId, services, barbers, anyBarber, onDone }: Props & { onDone: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [key] = useState(() => crypto.randomUUID());
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid gap-5" onSubmit={(e) => {
      const service_ids = new FormData(e.currentTarget).getAll('service');
      const { name, phone, barber_id } = formValues(e);
      submit({ method: 'POST', path: `/salons/${salonId}/walk-ins`, body: { key, name, phone, barber_id: barber_id || null, service_ids }, success: t('walk.done'), onSuccess: () => { onDone(); router.refresh(); } });
    }}>
      <TextField label={t('walk.name')} name="name" autoComplete="off" error={errors.name} />
      <TextField label={t('f.phone')} name="phone" type="tel" optional autoComplete="off" error={errors.phone} />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t('brb.services')}</legend>
        {services.map((s) => (
          <label key={s.id} className="flex items-center gap-3"><input type="checkbox" name="service" value={s.id} className="size-5 accent-gold" /> <span className="mr-auto">{localName(s, locale)}</span><span className="tabular-nums">{formatBdt(s.price_bdt, locale)}</span></label>
        ))}
        {errors.service_ids && <p className="text-sm text-danger">{fieldText(t, errors.service_ids)}</p>}
      </fieldset>
      <SelectField label={t('role.barber')} name="barber_id" error={errors.barber_id}>
        {anyBarber && <option value="">{t('book.any')}</option>}
        {barbers.map((b) => <option key={b.id} value={b.id}>{b.display_name}</option>)}
      </SelectField>
      <Button type="submit" pending={pending} className="justify-self-start">{t('walk.add')}</Button>
    </form>
  );
}
