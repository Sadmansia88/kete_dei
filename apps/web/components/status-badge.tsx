import { Ban, CircleCheck, Clock, PencilLine } from 'lucide-react';
import type { Translate } from '@ketedei/i18n';
import type { SalonStatus } from '@ketedei/types';

const LOOK = {
  pending: [Clock, 'text-gold-ink'],
  approved: [CircleCheck, 'text-success'],
  rejected: [PencilLine, 'text-danger'],
  suspended: [Ban, 'text-danger'],
} as const;

export function StatusBadge({ status, t }: { status: SalonStatus; t: Translate }) {
  const [Icon, tone] = LOOK[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${tone}`}>
      <Icon className="size-4" aria-hidden /> {t(`status.${status}`)}
    </span>
  );
}
