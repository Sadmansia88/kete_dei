import type { Metadata } from 'next';
import Link from 'next/link';
import { describeDevice, formatBdPhone, formatDate, formatNumber, formatTime, localName } from '@ketedei/business-logic';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { TextField } from '@/components/ui/field';
import { getI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { listAccounts, listSignIns, PEOPLE_PAGE, type SalonRoleOf } from '@/services/people';
import { requireSuperAdmin } from '@/services/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('people.title') });
const VIEWS = ['signins', 'accounts'] as const;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ t, locale }, { db }, raw] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const view = raw.view === 'accounts' ? 'accounts' : 'signins';
  const query = String(raw.q ?? '').trim().slice(0, 100);
  const offset = Math.min(Math.max(Math.trunc(Number(raw.offset)) || 0, 0), 1_000_000);
  const href = (v: string, at = 0) => `/admin/users?${new URLSearchParams({ view: v, ...(query && { q: query }), ...(at && { offset: String(at) }) })}`;
  const when = (iso: string) => `${formatDate(iso, locale)}, ${formatTime(iso, locale)}`;

  const { rows, more } = view === 'accounts'
    ? await listAccounts(db, { query, offset }).then(({ rows, more }) => ({ more, rows: rows.map((r) => ({ ...r, facts: [
      [t('people.last'), r.last_sign_in_at ? when(r.last_sign_in_at) : t('people.never')],
      [t('people.count'), formatNumber(Number(r.sign_in_count), locale)],
      [t('people.joined'), formatDate(r.joined_at, locale)],
    ], note: r.confirmed ? null : t('people.unconfirmed') })) }))
    : await listSignIns(db, { query, offset }).then(({ rows, more }) => ({ more, rows: rows.map((r) => ({ ...r, facts: [
      [t('people.at'), when(r.signed_in_at)],
      [t('people.device'), describeDevice(r.user_agent) ?? t('people.device.unknown')],
    ], note: null })) }));

  return (
    <div className="grid gap-8 py-10">
      <div className="grid gap-2">
        <h1 className="text-4xl">{t('people.title')}</h1>
        <p className="max-w-prose text-muted">{t('people.lead')}</p>
      </div>
      <nav aria-label={t('people.title')} className="flex gap-6 overflow-x-auto border-b border-line">
        {VIEWS.map((v) => (
          <Link key={v} href={href(v)} aria-current={v === view ? 'page' : undefined}
            className={cn('-mb-px shrink-0 border-b-2 py-3 text-sm font-semibold', v === view ? 'border-gold' : 'border-transparent text-muted hover:text-ink')}>{t(`people.${v}`)}</Link>
        ))}
      </nav>
      <form role="search" className="flex flex-wrap items-end gap-4">
        <input type="hidden" name="view" value={view} />
        <TextField key={query} label={t('people.query')} name="q" type="search" defaultValue={query} className="w-full sm:w-80" />
        <Button type="submit">{t('find.submit')}</Button>
      </form>
      {rows.length === 0 ? <EmptyState title={t('people.empty')} /> : (
        <ul className="border-t border-line">
          {rows.map((r) => {
            const roles = (r.salons as SalonRoleOf[]).map((s) => `${t(`role.${s.role}`)}, ${localName(s, locale)}`);
            if (r.platform_role === 'super_admin') roles.unshift(t('nav.admin'));
            return (
              <li key={r.id} className="grid gap-x-8 gap-y-3 border-b border-line py-5 md:grid-cols-2">
                <div className="grid min-w-0 content-start gap-0.5">
                  <p className="font-heading text-lg font-bold">{r.full_name}</p>
                  <p className="text-sm">{roles.join(' · ') || t('people.customer')}</p>
                  <p className="text-sm break-words text-muted">{[r.email, r.phone && formatBdPhone(r.phone)].filter(Boolean).join(' · ')}</p>
                  {r.note && <p className="text-sm text-danger">{r.note}</p>}
                </div>
                <dl className="flex flex-wrap content-start gap-x-8 gap-y-2">
                  {r.facts.map(([label, value]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="tabular-nums">{value}</dd></div>)}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      {(offset > 0 || more) && (
        <div className="flex gap-3">
          {offset > 0 && <Link href={href(view, Math.max(offset - PEOPLE_PAGE, 0))} className={buttonVariants({ variant: 'outline' })}>{t('people.prev')}</Link>}
          {more && <Link href={href(view, offset + PEOPLE_PAGE)} className={buttonVariants({ variant: 'outline' })}>{t('find.more')}</Link>}
        </div>
      )}
    </div>
  );
}
