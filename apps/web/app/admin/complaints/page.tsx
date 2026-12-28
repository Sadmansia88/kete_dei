import type { Metadata } from 'next';
import Link from 'next/link';
import { formatBdPhone, formatDate, formatDay, localName } from '@ketedei/business-logic';
import type { ComplaintStatus } from '@ketedei/types';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { PAGE, Pager, toOffset, toPage } from '@/components/ui/pager';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { requireSuperAdmin } from '@/services/session';
import { AnswerActions } from './answer';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.complaints') });
const TABS: ComplaintStatus[] = ['open', 'in_progress', 'resolved', 'dismissed'];

export default async function AdminComplaintsPage({ searchParams }: { searchParams: Promise<{ status?: string; offset?: string }> }) {
  const [{ t, locale }, { db }, raw] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const status = TABS.find((s) => s === raw.status) ?? 'open';
  const waiting = status === 'open' || status === 'in_progress';
  const offset = toOffset(raw.offset);
  const { rows, more } = toPage(must(await db.from('complaints')
    .select('id, body, resolution, created_at, salon:salons(slug, name, name_bn, phone), customer:profiles(full_name, phone), booking:bookings(business_date)')
    .eq('status', status).order('created_at', { ascending: waiting }).order('id').range(offset, offset + PAGE))); // the oldest waits longest
  return (
    <div className="grid gap-8 py-10">
      <h1 className="text-4xl">{t('adm.complaints')}</h1>
      <LinkTabs label={t('adm.complaints')} tabs={TABS.map((s) => ({ href: `/admin/complaints?status=${s}`, text: t(`cmp.st.${s}`), current: s === status }))} />
      {rows.length === 0 ? <EmptyState title={t('admin.empty')} /> : rows.map((c) => (
        <article key={c.id} className="grid justify-items-start gap-3 border-b border-line pb-6">
          <p className="max-w-prose whitespace-pre-line break-words text-lg">{c.body}</p>
          <p className="text-sm text-muted">
            {t('adm.cmp.from')}: {c.customer?.full_name}{c.customer?.phone && ` · ${formatBdPhone(c.customer.phone)}`} · {formatDate(c.created_at, locale)}
          </p>
          {c.salon && <p className="text-sm"><Link href={`/salons/${c.salon.slug}`} className="underline">{localName(c.salon, locale)}</Link> · {formatBdPhone(c.salon.phone)}{c.booking && ` · ${formatDay(c.booking.business_date, locale, 'short')}`}</p>}
          {c.resolution && <p className="max-w-prose border-l-4 border-gold pl-4 whitespace-pre-line break-words">{c.resolution}</p>}
          {waiting && <AnswerActions id={c.id} started={status === 'in_progress'} />}
        </article>
      ))}
      <Pager offset={offset} more={more} t={t} href={(at) => `/admin/complaints?status=${status}&offset=${at}`} />
    </div>
  );
}
