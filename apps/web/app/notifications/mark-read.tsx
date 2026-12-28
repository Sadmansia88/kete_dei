'use client';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { useSubmit } from '@/hooks/use-submit';

export function MarkRead({ until }: { until: string }) {
  const { t } = useI18n();
  const { submit, pending } = useSubmit();
  return <Button variant="outline" size="sm" pending={pending} onClick={() => submit({ method: 'PATCH', path: '/notifications', body: { until } })}>{t('nt.read')}</Button>;
}
