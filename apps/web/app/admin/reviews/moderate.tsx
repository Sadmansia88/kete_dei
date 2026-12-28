'use client';

import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { useSubmit } from '@/hooks/use-submit';

export function ModerateButton({ id, hidden, author }: { id: string; hidden: boolean; author: string }) {
  const { t } = useI18n();
  const { submit, pending } = useSubmit();
  const label = t(hidden ? 'adm.show' : 'adm.hide');
  return <Button size="sm" variant={hidden ? 'outline' : 'danger'} pending={pending} aria-label={`${label}: ${author}`}
    onClick={() => submit({ method: 'PATCH', path: `/admin/reviews/${id}`, body: { status: hidden ? 'published' : 'hidden' }, success: t('admin.done') })}>{label}</Button>;
}
