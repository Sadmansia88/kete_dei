import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { can, localName } from '@ketedei/business-logic';
import { StatusBadge } from '@/components/status-badge';
import { getI18n } from '@/lib/i18n';
import { getMySalon } from '@/services/salons';
import { BusinessNav } from './nav';

export default async function BusinessLayout({ children, params }: { children: React.ReactNode; params: Promise<{ salonId: string }> }) {
  const [{ t, locale }, { salon, role }] = await Promise.all([getI18n(), getMySalon((await params).salonId)]);
  return (
    <div className="grid gap-8 py-8 lg:grid-cols-[13rem_1fr] lg:gap-12">
      <aside className="grid min-w-0 content-start gap-4 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto">
        <div className="grid justify-items-start gap-1.5">
          <p className="font-heading text-xl leading-tight font-bold">{localName(salon, locale)}</p>
          <StatusBadge status={salon.status} t={t} />
          <Link href={`/salons/${salon.slug}`} className="inline-flex items-center gap-1.5 text-sm underline">
            {t('salon.view')} <ExternalLink className="size-3.5" aria-hidden />
          </Link>
        </div>
        <BusinessNav salonId={salon.id} money={can(role, 'money.view')} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
