'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { TextArea } from '@/components/ui/field';
import { formValues, useSubmit } from '@/hooks/use-submit';

export function AnswerActions({ id, started }: { id: string; started: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [ending, setEnding] = useState<'resolved' | 'dismissed' | null>(null);
  const path = `/admin/complaints/${id}`;
  const label = t(ending === 'dismissed' ? 'adm.cmp.dismiss' : 'adm.cmp.resolve');
  return (
    <div className="flex flex-wrap gap-3">
      {!started && <Button size="sm" variant="outline" pending={pending && !ending} onClick={() => submit({ method: 'PATCH', path, body: { status: 'in_progress' }, success: t('admin.done') })}>{t('adm.cmp.start')}</Button>}
      <Button size="sm" onClick={() => setEnding('resolved')}>{t('adm.cmp.resolve')}</Button>
      <Button size="sm" variant="ghost" onClick={() => setEnding('dismissed')}>{t('adm.cmp.dismiss')}</Button>
      <Dialog open={ending !== null} onOpenChange={(open) => { if (!open) setEnding(null); }} title={label} description={t('adm.cmp.lead')}>
        <form method="post" noValidate className="grid gap-5" onSubmit={(e) => submit({ method: 'PATCH', path, body: { ...formValues(e), status: ending }, success: t('admin.done'),
          onSuccess: () => { setEnding(null); router.refresh(); } })}>
          <TextArea label={t('adm.cmp.answer')} name="resolution" maxLength={2000} error={errors.resolution} />
          <Button type="submit" pending={pending} className="justify-self-start">{label}</Button>
        </form>
      </Dialog>
    </div>
  );
}
