'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';

const PAGES = [
  ['/admin', 'adm.overview'], ['/admin/salons', 'admin.title'], ['/admin/bookings', 'adm.bookings'], ['/admin/reports', 'adm.reports'], ['/admin/users', 'people.title'],
  ['/admin/reviews', 'adm.reviews'], ['/admin/complaints', 'adm.complaints'], ['/admin/subscriptions', 'adm.subscriptions'], ['/admin/settings', 'adm.settings'], ['/admin/audit', 'adm.audit'],
] as const;

export function AdminNav() {
  const { t } = useI18n();
  const path = usePathname();
  return (
    <nav aria-label={t('nav.admin')} className="flex gap-1 overflow-x-auto pt-6 lg:flex-wrap">
      {PAGES.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}
          className={cn('shrink-0 rounded-md px-3 py-2 text-sm font-semibold', path === href ? 'bg-sunken' : 'text-muted hover:bg-sunken')}>{t(label)}</Link>
      ))}
    </nav>
  );
}
