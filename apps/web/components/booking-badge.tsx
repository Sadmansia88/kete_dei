import { Ban, CircleCheck, CircleHelp, Clock, Scissors, UserX } from 'lucide-react';
import type { Translate } from '@ketedei/i18n';
import type { BookingStatus } from '@ketedei/types';

const LOOK = {
  pending: [Clock, 'text-gold-ink'], confirmed: [CircleCheck, 'text-success'], in_service: [Scissors, 'text-gold-ink'],
  completed: [CircleCheck, 'text-muted'], cancelled: [Ban, 'text-danger'], no_show: [UserX, 'text-danger'], unrecorded: [CircleHelp, 'text-muted'],
} as const;

export function BookingBadge({ status, t }: { status: BookingStatus; t: Translate }) {
  const [Icon, tone] = LOOK[status];
  return <span className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold ${tone}`}><Icon className="size-4" aria-hidden /> {t(`bs.${status}`)}</span>;
}
