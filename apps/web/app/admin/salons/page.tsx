import type { Metadata } from 'next';
import Link from 'next/link';
import { formatBdPhone, formatDate, localName } from '@ketedei/business-logic';
import type { SalonStatus } from '@ketedei/types';
import { EmptyState } from '@/components/ui/empty-state';
import { getI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { listSalonsForReview } from '@/services/salons';
import { requireSuperAdmin } from '@/services/session';
import { ReviewActions } from './actions';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('admin.title') });
const TABS: SalonStatus[] = ['pending', 'approved', 'rejected', 'suspended'];

export default async function AdminSalonsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ t, locale }, { db }, query] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const status = TABS.find((s) => s === query.status) ?? 'pending';
  const salons = await listSalonsForReview(db, status);
  return (
    <div className="grid gap-8 py-12">
      <h1 className="text-4xl">{t('admin.title')}</h1>
      <nav aria-label={t('admin.title')} className="flex gap-6 overflow-x-auto border-b border-line">
        {TABS.map((s) => (
          <Link key={s} href={`/admin/salons?status=${s}`} aria-current={s === status ? 'page' : undefined}
            className={cn('-mb-px shrink-0 border-b-2 py-3 text-sm font-semibold', s === status ? 'border-gold' : 'border-transparent text-muted hover:text-ink')}>{t(`admin.tab.${s}`)}</Link>
        ))}
      </nav>
      {salons.length === 0 ? <EmptyState title={t('admin.empty')} /> : salons.map((s) => {
        const owner = s.salon_members[0]?.profile;
        const facts = [
          [t('f.address'), `${s.address_line}, ${s.area}, ${s.district ? localName(s.district, locale) : ''}`],
          [t('f.salon_phone'), formatBdPhone(s.phone)],
          [t('admin.owner'), owner ? `${owner.full_name}${owner.phone ? ` · ${formatBdPhone(owner.phone)}` : ''}` : ''],
          [t('f.contact'), s.salon_verifications?.contact_name ?? ''],
          [t('f.license'), s.salon_verifications?.trade_license_no ?? t('admin.no_license')],
          [t('admin.submitted'), s.salon_verifications ? formatDate(s.salon_verifications.submitted_at, locale) : ''],
        ];
        return (
          <article key={s.id} className="grid gap-5 border-b border-line pb-8">
            <div>
              <h2 className="text-2xl"><Link href={`/salons/${s.slug}`} className="hover:underline">{localName(s, locale)}</Link></h2>
              {s.description && <p className="max-w-prose text-muted">{s.description}</p>}
            </div>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {facts.map(([label, value]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd>{value}</dd></div>)}
            </dl>
            {s.salon_verifications?.decision_reason && <p className="border-l-4 border-gold pl-4">{s.salon_verifications.decision_reason}</p>}
            <ReviewActions salonId={s.id} status={s.status} />
          </article>
        );
      })}
    </div>
  );
}
