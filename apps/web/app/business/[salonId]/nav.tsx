'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Banknote, CalendarDays, Clock, LayoutDashboard, Scissors, Star, Store, UserRound, Users, Contact, type LucideIcon } from 'lucide-react';
import type { MessageKey } from '@ketedei/i18n';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';

const TABS: readonly [string, MessageKey, LucideIcon, boolean?][] = [
  ['', 'biz.tab.overview', LayoutDashboard],
  ['/bookings', 'biz.tab.bookings', CalendarDays],
  ['/revenue', 'biz.tab.revenue', Banknote, true],
  ['/customers', 'biz.tab.customers', Contact, true],
  ['/reviews', 'biz.tab.reviews', Star],
  ['/services', 'biz.tab.services', Scissors],
  ['/barbers', 'biz.tab.barbers', UserRound],
  ['/hours', 'biz.tab.hours', Clock],
  ['/profile', 'biz.tab.profile', Store],
  ['/team', 'biz.tab.team', Users],
];

export function BusinessNav({ salonId, money }: { salonId: string; money: boolean }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={t('nav.business')} className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:px-0">
      {TABS.map(([path, label, Icon, managers]) => {
        if (managers && !money) return null;
        const href = `/business/${salonId}${path}`;
        const current = pathname === href;
        return (
          <Link key={path} href={href} aria-current={current ? 'page' : undefined}
            className={cn('flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium', current ? 'bg-primary text-on-primary' : 'hover:bg-sunken')}>
            <Icon className="size-4" aria-hidden /> {t(label)}
          </Link>
        );
      })}
    </nav>
  );
}
