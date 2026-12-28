import { formatDate } from '@ketedei/business-logic';
import type { Translate } from '@ketedei/i18n';
import type { Locale } from '@ketedei/types';
import { Stars } from './stars';

export type ReviewView = { id: string; author_name: string; rating: number; comment: string | null; created_at: string };

export function ReviewItem({ review: r, t, locale, children }: { review: ReviewView; t: Translate; locale: Locale; children?: React.ReactNode }) {
  return (
    <li className="grid justify-items-start gap-1.5 border-b border-line py-5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><Stars rating={r.rating} t={t} locale={locale} /> <span className="font-semibold">{r.author_name}</span> <span className="text-sm text-muted">{formatDate(r.created_at, locale)}</span></p>
      {r.comment && <p className="max-w-prose whitespace-pre-line break-words">{r.comment}</p>}
      {children}
    </li>
  );
}
