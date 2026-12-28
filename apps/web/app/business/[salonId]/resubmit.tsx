'use client';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { useSubmit } from '@/hooks/use-submit';

export function ResubmitButton({ salonId }: { salonId: string }) {
  const { t } = useI18n();
  const { submit, pending } = useSubmit();
  return (
    <Button pending={pending} onClick={() => submit({ method: 'POST', path: `/salons/${salonId}/verification`, success: t('biz.new.done') })}>
      {t('biz.resubmit')}
    </Button>
  );
}
