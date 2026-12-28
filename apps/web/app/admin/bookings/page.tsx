import type { Metadata } from 'next';
import Link from 'next/link';
import { formatBdPhone, formatBdt, formatDate, formatDay, formatNumber, formatTime, localName } from '@ketedei/business-logic';
import type { BookingStatus } from '@ketedei/types';
import { BookingBadge } from '@/components/booking-badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SelectField, TextField } from '@/components/ui/field';
import { Pager, toOffset, toPage } from '@/components/ui/pager';
import { must } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { requireSuperAdmin } from '@/services/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.bookings') });
const STATUSES: BookingStatus[] = ['pending', 'confirmed', 'in_service', 'completed', 'cancelled', 'no_show', 'unrecorded'];

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ t, locale }, { db }, raw] = await Promise.all([getI18n(), requireSuperAdmin(), searchParams]);
  const q = String(raw.q ?? '').trim().slice(0, 80);
  const status = STATUSES.find((s) => s === raw.status);
  const offset = toOffset(raw.offset);
  const { rows, more } = toPage(must(await db.rpc('admin_bookings', { p_query: q, p_status: status, p_offset: offset })));
  return (
    <div className="grid gap-8 py-10">
      <h1 className="text-4xl">{t('adm.bookings')}</h1>
      <form role="search" className="flex flex-wrap items-end gap-4">
        <TextField key={q} label={t('adm.bk.query')} name="q" type="search" defaultValue={q} className="w-full sm:w-80" />
        <SelectField key={status} label={t('adm.status')} name="status" defaultValue={status ?? ''}>
          <option value="">{t('adm.status.all')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`bs.${s}`)}</option>)}
        </SelectField>
        <Button type="submit">{t('find.submit')}</Button>
      </form>
      {rows.length === 0 ? <EmptyState title={t('admin.empty')} /> : (
        <ul className="border-t border-line">
          {rows.map((b) => (
            <li key={b.id} className="grid gap-2 border-b border-line py-4 sm:grid-cols-[1fr_auto]">
              <div className="grid min-w-0 gap-0.5">
                <p className="font-semibold">{b.customer_name}{b.customer_phone && <span className="font-normal text-muted"> · {formatBdPhone(b.customer_phone)}</span>}</p>
                <p><Link href={`/salons/${b.salon_slug}`} className="underline">{localName({ name: b.salon_name, name_bn: b.salon_name_bn }, locale)}</Link>{b.barber && ` · ${b.barber}`}</p>
                <p className="text-sm text-muted">{formatDay(b.business_date, locale, 'short')} · {b.starts_at ? formatTime(b.starts_at, locale) : b.serial ? t('bk.serial_no', { n: formatNumber(b.serial, locale) }) : ''} · {formatBdt(b.total, locale)}{b.source === 'walk_in' && ` · ${t('walk.source')}`}</p>
                <p className="text-sm text-muted">{t('adm.booked')} {formatDate(b.created_at, locale)}, {formatTime(b.created_at, locale)}</p>
              </div>
              <div className="grid content-start gap-1 sm:justify-items-end"><BookingBadge status={b.status} t={t} />{b.taken > 0 && <span className="text-sm tabular-nums">{t('rep.taken')}: {formatBdt(b.taken, locale)}</span>}</div>
            </li>
          ))}
        </ul>
      )}
      <Pager offset={offset} more={more} t={t} href={(at) => `/admin/bookings?${new URLSearchParams({ q, status: status ?? '', offset: String(at) })}`} />
    </div>
  );
}
