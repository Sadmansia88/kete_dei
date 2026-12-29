import type { Translate } from '@ketedei/i18n';
import { cn } from '@/lib/utils';

/** A turning pole means open, as it does on the street. The words say it too. */
export const OpenSign = ({ open, t }: { open: boolean; t: Translate }) => (
  <span className={cn('inline-flex items-center gap-2 font-semibold', open ? 'text-success' : 'text-muted')}>
    <span aria-hidden className={cn('h-5 w-2.5 rounded-full ring-1 ring-field', open ? 'pole-small' : 'bg-sunken')} />{t(open ? 'salon.open' : 'salon.closed')}
  </span>
);
