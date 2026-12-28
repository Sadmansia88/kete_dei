'use client';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useI18n } from '@/components/i18n-provider';

export function StrandDialog({ open, pending, onClose, onForce }: { open: boolean; pending: boolean; onClose: () => void; onForce: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog open={open} onOpenChange={onClose} title={t('strand.title')} description={t('strand.body')}>
      <div className="flex gap-3">
        <Button variant="danger" pending={pending} onClick={onForce}>{t('strand.save')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('action.cancel')}</Button>
      </div>
    </Dialog>
  );
}
