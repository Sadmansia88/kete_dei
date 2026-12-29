import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { addDays, formatBdt, formatDay, formatDuration, formatTime, localName } from '@ketedei/business-logic';
import { uuid } from '@ketedei/validation';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { getI18n } from '@/lib/i18n';
import { userClient } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { availableSlots, barberOptions } from '@/services/bookings';
import { businessDate, getSalonBySlug } from '@/services/salons';
import { getProfile, phoneWasDropped } from '@/services/session';
import { ConfirmBooking } from './confirm';
import { PhoneForm } from './phone';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t, locale }, salon] = await Promise.all([getI18n(), getSalonBySlug((await params).slug)]);
  return salon ? { title: t('book.title', { salon: localName(salon, locale) }) } : {};
}

const Step = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="grid gap-5">
    <div><h2 className="text-2xl">{title}</h2>{hint && <p className="text-muted">{hint}</p>}</div>
    {children}
  </section>
);
const option = 'flex items-center gap-4 border-b border-line py-4 hover:bg-sunken/60';

/** The choices so far live in the address, so Back, refresh and signing in all keep them. */
export default async function BookPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const [{ t, locale }, salon, raw] = await Promise.all([getI18n(), getSalonBySlug(slug), searchParams]);
  if (!salon || salon.status !== 'approved') notFound();
  const one = (key: string) => (typeof raw[key] === 'string' ? raw[key] : undefined);
  const wanted = [raw.s ?? []].flat();
  const chosen = salon.services.filter((s) => wanted.includes(s.id)).slice(0, 5);
  const ids = chosen.map((s) => s.id);

  type Choice = { b?: string; m?: string; d?: string; t?: string };
  const href = (choice: Choice) => {
    const query = new URLSearchParams(ids.map((id) => ['s', id]));
    for (const [k, v] of Object.entries(choice)) if (v) query.set(k, v);
    return `/book/${slug}?${query}`;
  };
  const crumb = (label: string, value: string, to: string) => (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-3">
      <div><p className="text-sm text-muted">{label}</p><p className="font-medium">{value}</p></div>
      <Link href={to} className="shrink-0 text-sm underline" aria-label={`${t('book.change')}: ${label}`}>{t('book.change')}</Link>
    </div>
  );
  const page = (summary: React.ReactNode, body: React.ReactNode) => (
    <div className="mx-auto grid max-w-2xl gap-8 py-12">
      <h1 className="text-3xl sm:text-4xl">{t('book.title', { salon: localName(salon, locale) })}</h1>
      {summary && <div className="border-t border-line">{summary}</div>}
      {body}
    </div>
  );

  // 1. Services
  if (ids.length === 0) {
    return page(null, salon.services.length === 0 ? <p className="text-muted">{t('salon.prices.empty')}</p> : (
      <form className="grid gap-6">
        <Step title={t('book.services')} hint={t('book.services.hint')}>
          <ul className="border-t border-line">
            {salon.services.map((s) => (
              <li key={s.id}>
                <label className={option}>
                  <input type="checkbox" name="s" value={s.id} className="size-5 shrink-0 accent-gold" />
                  <span className="mr-auto"><span className="block font-medium">{localName(s, locale)}</span><span className="text-sm text-muted">{formatDuration(s.duration_minutes, locale)}</span></span>
                  <span className="font-heading font-bold tabular-nums">{formatBdt(s.price_bdt, locale)}</span>
                </label>
              </li>
            ))}
          </ul>
        </Step>
        <Button type="submit" className="justify-self-start">{t('book.continue')}</Button>
      </form>
    ));
  }
  const total = chosen.reduce((sum, s) => sum + s.price_bdt, 0);
  const minutes = chosen.reduce((sum, s) => sum + s.duration_minutes, 0);
  const servicesLine = crumb(t('biz.tab.services'), `${chosen.map((s) => localName(s, locale)).join(', ')} · ${formatDuration(minutes, locale)} · ${formatBdt(total, locale)}`, `/book/${slug}`);
  const options = await barberOptions(salon.id, ids);
  if (options.length === 0) return page(servicesLine, <EmptyState title={t('brb.empty.title')} body={salon.barbers.length ? t('book.no_barber') : t('salon.call_to_book')} />);

  const waitingText = (n: number) => (n === 0 ? t('book.waiting.0') : t('book.waiting', { n: new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en').format(n) }));
  const serialText = (o: (typeof options)[number]) =>
    o.serial_state === 'open' ? `${waitingText(o.waiting)} · ${t('book.around', { time: formatTime(o.serial_starts_at, locale) })}` : t(`book.state.${o.serial_state}` as 'book.state.off');
  const soonest = options.filter((o) => o.serial_state === 'open').sort((a, b) => a.serial_starts_at.localeCompare(b.serial_starts_at))[0];

  // 2. Barber
  const picked = one('b');
  const barber = options.find((o) => o.barber_id === picked);
  if (!barber && picked !== 'any') {
    return page(servicesLine, (
      <Step title={t('book.barber')}>
        <ul className="border-t border-line">
          {options.length > 1 && (
            <li><Link href={href({ b: 'any' })} className={option}>
              <span className="mr-auto"><span className="block font-heading text-lg font-bold">{t('book.any')}</span><span className="text-sm text-muted">{t('book.any.hint')}</span></span><ChevronRight className="size-4 text-muted" aria-hidden />
            </Link></li>
          )}
          {options.map((o) => (
            <li key={o.barber_id}><Link href={href({ b: o.barber_id })} className={option}>
              <span className="mr-auto min-w-0"><span className="block font-heading text-lg font-bold">{o.display_name}</span>
                {o.bio && <span className="block text-sm">{o.bio}</span>}<span className="text-sm text-muted">{serialText(o)}</span></span>
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link></li>
          ))}
        </ul>
      </Step>
    ));
  }
  const b = barber?.barber_id ?? 'any';
  const summary = <>{servicesLine}{crumb(t('role.barber'), barber?.display_name ?? t('book.any'), href({}))}</>;

  // 3. Serial or appointment
  const mode = one('m');
  const queue = barber ?? soonest;
  const serialOpen = queue?.serial_state === 'open';
  if (mode !== 'appointment' && !(mode === 'serial' && serialOpen)) {
    return page(summary, (
      <Step title={t('book.mode')}>
        <div className="grid gap-4 sm:grid-cols-2">
          {([['serial', 'book.serial'], ['appointment', 'book.appointment']] as const).map(([m, label]) => {
            const enabled = m === 'appointment' || serialOpen;
            const body = <>
              <span className="font-heading text-xl font-bold">{t(label)}</span>
              <span className="text-sm text-muted">{t(`${label}.hint`)}</span>
              {m === 'serial' && <span className={cn('text-sm font-semibold', enabled ? 'text-success' : 'text-danger')}>{queue ? serialText(queue) : t('error.serial_unavailable')}</span>}
            </>;
            const box = 'grid content-start gap-1.5 rounded-lg border p-5';
            return enabled ? <Link key={m} href={href({ b, m })} className={cn(box, 'border-field bg-surface hover:border-ink')}>{body}</Link>
              : <div key={m} aria-disabled className={cn(box, 'border-line')}>{body}</div>;
          })}
        </div>
      </Step>
    ));
  }
  const modeLine = crumb(t('book.mode'), t(mode === 'serial' ? 'book.serial' : 'book.appointment'), href({ b }));

  // 4. Day and time
  let when: { date: string; at: string } | null = null;
  if (mode === 'appointment') {
    const db = await userClient();
    const today = await businessDate(db, salon.id);
    const days = Array.from({ length: 31 }, (_, i) => addDays(today, i));
    const date = days.find((d) => d === one('d')) ?? days[0]!;
    const slots = await availableSlots(db, salon.id, ids, date, barber?.barber_id);
    const at = slots.find((s) => Date.parse(s) === Date.parse(one('t') ?? ''));
    if (!at) {
      return page(<>{summary}{modeLine}</>, (
        <Step title={t('book.when')}>
          <nav aria-label={t('day.pick')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
            {days.map((d) => (
              <Link key={d} href={href({ b, m: mode, d })} scroll={false} aria-current={d === date ? 'date' : undefined}
                className={cn('shrink-0 rounded-md border px-3 py-2 text-sm font-medium', d === date ? 'border-primary bg-primary text-on-primary' : 'border-field hover:bg-sunken')}>
                {d === today ? t('day.today') : formatDay(d, locale, 'short')}
              </Link>
            ))}
          </nav>
          {slots.length === 0 ? <p className="text-muted">{t('book.no_slots')}</p> : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label={formatDay(date, locale)}>
              {slots.map((s) => (
                <li key={s}><Link href={href({ b, m: mode, d: date, t: s })} className="block rounded-md border border-field bg-surface py-2.5 text-center text-sm font-semibold tabular-nums hover:border-ink">{formatTime(s, locale)}</Link></li>
              ))}
            </ul>
          )}
        </Step>
      ));
    }
    when = { date, at };
  }

  // 5. Confirm
  const profile = await getProfile();
  const back = href({ b, m: mode, d: when?.date, t: when?.at });
  return page(<>{summary}{modeLine}{when && crumb(t('book.when'), `${formatDay(when.date, locale)}, ${formatTime(when.at, locale)}`, href({ b, m: mode, d: when.date }))}</>, (
    <Step title={t('book.review')}>
      <div className="grid gap-1">
        <p className="flex items-baseline gap-3 font-heading text-xl font-bold"><span>{t('book.total')}</span><span className="leader" aria-hidden /><span className="tabular-nums">{formatBdt(total, locale)}</span></p>
        <p className="text-sm text-muted">{t('book.pay')}{when && !salon.auto_confirm_appointments && <> {t('book.manual')}</>}</p>
        {!when && queue && <p className="font-semibold text-success">{serialText(queue)}</p>}
      </div>
      {!profile ? <Link href={`/login?next=${encodeURIComponent(back)}`} className={buttonVariants({ className: 'justify-self-start' })}>{t('book.signin')}</Link>
        : !profile.phone ? <PhoneForm fullName={profile.full_name} locale={profile.locale} reason={t((await phoneWasDropped()) ? 'account.phone_dropped' : 'book.phone')} />
        : <ConfirmBooking name={profile.full_name} retryHref={href({ b, m: when ? mode : undefined, d: when?.date })}
            booking={{ salon_id: salon.id, service_ids: ids, barber_id: barber?.barber_id ?? null, mode: when ? 'appointment' : 'live_serial', date: when?.date ?? null, starts_at: when?.at ?? null }} />}
    </Step>
  ));
}
