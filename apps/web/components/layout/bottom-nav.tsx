'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, House, Search, UserRound } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';

const TABS = [['/', 'nav.home', House], ['/salons', 'nav.salons', Search], ['/bookings', 'nav.bookings', CalendarDays], ['/account', 'nav.account', UserRound]] as const;

/** The four places a customer goes, under the thumb. Work areas and the booking steps have their own bars. */
export function BottomNav() {
  const { t } = useI18n();
  const path = usePathname();
  if (/^\/(business|admin|book)(\/|$)/.test(path)) return null;
  return (
    <>
      <div aria-hidden className="h-16 bg-sunken md:hidden" />
      <nav aria-label={t('nav.menu')} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {TABS.map(([href, label, Icon]) => {
          const current = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={current ? 'page' : undefined} className={cn('relative grid h-16 content-center justify-items-center gap-1 text-xs font-medium transition active:scale-95', current ? 'text-ink' : 'text-muted')}>
              {current && <span aria-hidden className="pole absolute inset-x-5 top-0 h-1 rounded-b-full" />}
              <Icon className="size-5" aria-hidden />{t(label)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
