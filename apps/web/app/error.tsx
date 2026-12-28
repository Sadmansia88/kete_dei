'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="grid justify-items-start gap-4 py-24">
      <h1 className="text-4xl">{t('page.error.title')}</h1>
      <p className="text-lg text-muted">{t('page.error.body')}</p>
      <Button onClick={reset}>{t('action.retry')}</Button>
    </div>
  );
}
