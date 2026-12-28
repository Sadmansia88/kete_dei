import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDate, formatTime } from '@ketedei/business-logic';
import { noticeText } from '@ketedei/i18n';
import { PushControl } from '@/components/live/push-control';
import { EmptyState } from '@/components/ui/empty-state';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { requireProfile } from '@/services/session';
import { MarkRead } from './mark-read';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('nav.notifications') });

export default async function NotificationsPage() {
  const [{ t, locale }, { db, user }] = await Promise.all([getI18n(), requireProfile()]);
  const notices = must(await db.from('notifications').select('id, kind, salon_id, data, read_at, created_at').eq('profile_id', user.id).order('created_at', { ascending: false }).limit(60))
    .flatMap((n) => { const notice = noticeText(n, t, locale); return notice ? [{ ...n, ...notice }] : []; });
  const newest = notices[0];
  return (
    <div className="mx-auto grid max-w-3xl gap-10 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">{t('nav.notifications')}</h1>
        {newest && notices.some((n) => !n.read_at) && <MarkRead until={newest.created_at} />}
      </div>
      <PushControl />
      {notices.length === 0 ? <EmptyState title={t('nt.empty.title')} body={t('nt.empty.body')} /> : (
        <ul className="border-t border-line">
          {notices.map((n) => (
            <li key={n.id} className="border-b border-line">
              <Link href={n.href} className="flex items-start gap-3 py-4 hover:underline">
                <span className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? '' : 'bg-gold'}`} aria-hidden />
                <span className="grid gap-0.5">
                  <span className={n.read_at ? '' : 'font-semibold'}>{!n.read_at && <span className="sr-only">{t('nt.unread')}: </span>}{n.text}</span>
                  <span className="text-sm text-muted">{formatDate(n.created_at, locale)}, {formatTime(n.created_at, locale)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
