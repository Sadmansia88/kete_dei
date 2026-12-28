'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SalonStatus } from '@ketedei/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { TextArea } from '@/components/ui/field';
import { useI18n } from '@/components/i18n-provider';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function ReviewActions({ salonId, status }: { salonId: string; status: SalonStatus }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [refusing, setRefusing] = useState(false);
  if (status === 'rejected') return null; // The owner sends it back when it is fixed.
  const path = `/admin/salons/${salonId}/review`;
  const refusal = status === 'pending' ? 'rejected' : 'suspended';
  const label = t(status === 'pending' ? 'admin.reject' : 'admin.suspend');
  return (
    <div className="flex gap-3">
      {status !== 'approved' && (
        <Button pending={pending && !refusing} onClick={() => submit({ method: 'POST', path, body: { decision: 'approved' }, success: t('admin.done') })}>
          {t(status === 'pending' ? 'admin.approve' : 'admin.restore')}
        </Button>
      )}
      {status !== 'suspended' && <Button variant="danger" onClick={() => setRefusing(true)}>{label}</Button>}
      <Dialog open={refusing} onOpenChange={setRefusing} title={label} description={t('admin.reason.lead')}>
        <form method="post" noValidate className="grid gap-5" onSubmit={(e) => submit({ method: 'POST', path, body: { decision: refusal, ...formValues(e) },
          success: t('admin.done'), onSuccess: () => { setRefusing(false); router.refresh(); } })}>
          <TextArea label={t('f.reason')} name="reason" error={errors.reason} />
          <Button type="submit" variant="danger" pending={pending} className="justify-self-start">{label}</Button>
        </form>
      </Dialog>
    </div>
  );
}
