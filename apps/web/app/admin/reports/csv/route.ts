import type { NextRequest } from 'next/server';
import { csvCell, reportRange } from '@ketedei/business-logic';
import { getI18n } from '@/lib/i18n';
import { dhakaToday, salonRows } from '@/services/reports';
import { requireSuperAdmin } from '@/services/session';

/** Layouts do not guard route handlers, so this checks for itself. The database function checks again. */
export async function GET(request: NextRequest) {
  const [{ db }, { t }] = await Promise.all([requireSuperAdmin(), getI18n()]);
  const range = reportRange(request.nextUrl.searchParams.get('days'), dhakaToday());
  const rows = await salonRows(db, range);
  const lines = [
    [t('adm.salon'), t('f.area'), t('adm.status'), t('adm.bookings'), t('rep.completed'), t('rep.cancelled'), t('rep.no_show'), t('adm.taken'), t('rev.rating'), t('adm.reviews'), t('adm.fees'), t('sub.plan'), t('sub.until', { date: '' }).trim()],
    ...rows.map((r) => [r.name, r.area, t(`status.${r.status}`), r.bookings, r.completed, r.cancelled, r.no_shows, r.taken, r.rating, r.review_count, r.fees, r.plan, r.paid_until?.slice(0, 10) ?? null]),
  ].map((line) => line.map(csvCell).join(','));
  // The mark at the start tells Excel the file is UTF-8, so Bangla names survive.
  return new Response(`\uFEFF${lines.join('\r\n')}\r\n`, { headers: {
    'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="kete-dei-${range.from}-to-${range.to}.csv"`, 'cache-control': 'private, no-store' } });
}
