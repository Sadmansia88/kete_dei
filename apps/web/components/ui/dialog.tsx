'use client';

import { Dialog as Primitive } from 'radix-ui';
import { X } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: React.ReactNode };

export function Dialog({ open, onOpenChange, title, description, children }: Props) {
  const { t } = useI18n();
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Portal>
        <Primitive.Overlay className="veil fixed inset-0 z-40 bg-[#171717]/60" />
        <Primitive.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className="sheet fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-lg bg-surface p-6 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="grid gap-1.5">
              <Primitive.Title className="text-xl">{title}</Primitive.Title>
              {description && <Primitive.Description className="text-muted">{description}</Primitive.Description>}
            </div>
            <Primitive.Close className="-mt-1 -mr-2 grid size-10 place-items-center rounded-md hover:bg-sunken" aria-label={t('action.close')}>
              <X className="size-5" aria-hidden />
            </Primitive.Close>
          </div>
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
