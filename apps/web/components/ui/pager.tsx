import Link from 'next/link';
import type { Translate } from '@ketedei/i18n';
import { buttonVariants } from './button';

export const PAGE = 50;
/** Lists fetch one row more than a page, which says whether another page exists. */
export const toPage = <T,>(rows: T[]) => ({ rows: rows.slice(0, PAGE), more: rows.length > PAGE });
export const toOffset = (raw: string | undefined) => Math.min(Math.max(Math.trunc(Number(raw)) || 0, 0), 1_000_000);

export function Pager({ offset, more, href, t }: { offset: number; more: boolean; href: (offset: number) => string; t: Translate }) {
  if (offset === 0 && !more) return null;
  return (
    <div className="flex gap-3">
      {offset > 0 && <Link href={href(Math.max(offset - PAGE, 0))} className={buttonVariants({ variant: 'outline' })}>{t('people.prev')}</Link>}
      {more && <Link href={href(offset + PAGE)} className={buttonVariants({ variant: 'outline' })}>{t('find.more')}</Link>}
    </div>
  );
}
