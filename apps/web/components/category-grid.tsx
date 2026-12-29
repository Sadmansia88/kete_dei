import Link from 'next/link';
import { MAIN_CATEGORIES } from '@ketedei/business-logic';
import type { Translate } from '@ketedei/i18n';
import type { ServiceCategory } from '@ketedei/types';
import { cn } from '@/lib/utils';
import { CategoryIcon } from './category-icon';

/** One tray of tools: shared edges, not twelve separate cards. */
export const CategoryGrid = ({ t }: { t: Translate }) => (
  <ul className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4 lg:grid-cols-6">
    {MAIN_CATEGORIES.map((c) => (
      <li key={c} className="bg-surface">
        <Link href={`/salons?category=${c}`} className="grid h-full justify-items-center gap-2.5 px-2 py-6 text-center font-medium transition-colors -outline-offset-2 hover:bg-sunken">
          <CategoryIcon category={c} className="size-12" />{t(`cat.${c}`)}
        </Link>
      </li>
    ))}
  </ul>
);

/** The same categories as a filter that scrolls sideways on a phone. */
export function CategoryFilter({ t, current, href }: { t: Translate; current?: ServiceCategory; href: (c?: ServiceCategory) => string }) {
  const chip = 'flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 font-medium transition-colors';
  return (
    <nav aria-label={t('cat.label')} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
      {[undefined, ...MAIN_CATEGORIES].map((c) => (
        <Link key={c ?? 'all'} href={href(c)} scroll={false} aria-current={c === current ? 'page' : undefined}
          className={cn(chip, c === current ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface hover:border-field')}>
          {c && <CategoryIcon category={c} className="size-6" />}{t(c ? `cat.${c}` : 'cat.all')}
        </Link>
      ))}
    </nav>
  );
}
