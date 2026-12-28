import type { Metadata } from 'next';
import { formatDate, formatTime, localName } from '@ketedei/business-logic';
import type { MessageKey } from '@ketedei/i18n';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SelectField } from '@/components/ui/field';
import { Pager, toOffset, toPage } from '@/components/ui/pager';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { requireSuperAdmin } from '@/services/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.audit') });
const ENTITIES = ['salons', 'salon_verifications', 'salon_members', 'salon_invitations', 'services', 'barbers', 'business_hours', 'bookings', 'payments', 'reviews', 'complaints',
  'salon_subscriptions', 'subscription_payments', 'subscription_plans', 'platform_settings', 'profiles'] as const;
const show = (v: unknown) => (v === null || v === '' ? '–' : typeof v === 'object' ? JSON.stringify(v) : String(v)).slice(0, 120);

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ type?: string; offset?: string }> }) {
  const [{ t, locale }, { db }, raw] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const type = ENTITIES.find((e) => e === raw.type);
  const offset = toOffset(raw.offset);
  const { rows, more } = toPage(must(await db.rpc('admin_audit', { p_entity: type, p_offset: offset })));
  return (
    <div className="grid gap-8 py-10">
      <div className="grid gap-2"><h1 className="text-4xl">{t('adm.audit')}</h1><p className="max-w-prose text-muted">{t('aud.lead')}</p></div>
      <form className="flex flex-wrap items-end gap-4">
        <SelectField key={type} label={t('aud.kind')} name="type" defaultValue={type ?? ''}>
          <option value="">{t('aud.all')}</option>
          {ENTITIES.map((e) => <option key={e} value={e}>{t(`aud.e.${e}`)}</option>)}
        </SelectField>
        <Button type="submit">{t('find.submit')}</Button>
      </form>
      {rows.length === 0 ? <EmptyState title={t('admin.empty')} /> : (
        <ul className="border-t border-line">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-1 border-b border-line py-4">
              <p><strong>{r.actor ?? t('aud.system')}</strong> {t(`aud.${r.action}` as MessageKey)}: {ENTITIES.some((e) => e === r.entity) ? t(`aud.e.${r.entity}` as MessageKey) : r.entity}{r.salon_name && <span className="text-muted"> · {localName({ name: r.salon_name, name_bn: r.salon_name_bn }, locale)}</span>}</p>
              {r.changes && <ul className="text-sm break-words text-muted">{Object.entries(r.changes as Record<string, [unknown, unknown]>).map(([k, [from, to]]) => <li key={k}>{k}: {show(from)} → {show(to)}</li>)}</ul>}
              <p className="text-sm text-muted">{formatDate(r.created_at, locale)}, {formatTime(r.created_at, locale)}</p>
            </li>
          ))}
        </ul>
      )}
      <Pager offset={offset} more={more} t={t} href={(at) => `/admin/audit?type=${type ?? ''}&offset=${at}`} />
    </div>
  );
}
