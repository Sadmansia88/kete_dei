import Link from 'next/link';
import { cn } from '@/lib/utils';

export function LinkTabs({ label, tabs }: { label: string; tabs: { href: string; text: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex gap-6 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={tab.current ? 'page' : undefined}
          className={cn('-mb-px shrink-0 border-b-2 py-3 text-sm font-semibold', tab.current ? 'border-gold' : 'border-transparent text-muted hover:text-ink')}>{tab.text}</Link>
      ))}
    </nav>
  );
}
