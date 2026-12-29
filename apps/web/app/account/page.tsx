import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { formatBdPhone, localName } from '@ketedei/business-logic';
import { StatusBadge } from '@/components/status-badge';
import { buttonVariants } from '@/components/ui/button';
import { getI18n } from '@/lib/i18n';
import { getMyWork, phoneWasDropped, requireProfile } from '@/services/session';
import { AcceptInvitation, ProfileForm } from './forms';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('account.title') });

export default async function AccountPage() {
  const [{ t, locale }, { profile, user }, { salons, invitations }, dropped] = await Promise.all([getI18n(), requireProfile(), getMyWork(), phoneWasDropped()]);
  return (
    <div className="grid gap-12 py-12">
      <div className="grid gap-3">
        <h1 className="text-4xl">{t('account.title')}</h1>
        <p className="flex gap-5"><Link href="/bookings" className="underline">{t('nav.bookings')}</Link><Link href="/favourites" className="underline">{t('nav.favourites')}</Link></p>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <section className="grid content-start gap-5">
          <h2 className="border-b border-line pb-3 text-2xl">{t('account.details')}</h2>
          {dropped && <p role="status" className="border-l-4 border-gold pl-4">{t('account.phone_dropped')}</p>}
          <ProfileForm email={user.email ?? ''} fullName={profile.full_name}
            phone={profile.phone ? formatBdPhone(profile.phone) : ''} locale={profile.locale} />
        </section>
        <div className="grid content-start gap-12">
          {invitations.length > 0 && (
            <section className="grid gap-4">
              <h2 className="border-b border-line pb-3 text-2xl">{t('account.invites')}</h2>
              {invitations.map((i) => (
                <div key={i.id} className="grid justify-items-start gap-3">
                  <p>{t('account.invite', { salon: i.salon_name, role: t(`role.${i.role}`) })}</p>
                  <AcceptInvitation id={i.id} />
                </div>
              ))}
            </section>
          )}
          <section className="grid gap-4">
            <h2 className="border-b border-line pb-3 text-2xl">{t('account.salons')}</h2>
            {salons.length === 0 && <p className="text-muted">{t('account.salons.empty')}</p>}
            <ul>
              {salons.map(({ role, salon }) => salon && (
                <li key={salon.id} className="border-b border-line">
                  <Link href={`/business/${salon.id}`} className="group flex items-center gap-4 py-4">
                    <span className="mr-auto grid gap-1">
                      <span className="font-heading text-lg font-bold group-hover:underline">{localName(salon, locale)}</span>
                      <span className="text-sm text-muted">{salon.area} · {t(`role.${role}`)}</span>
                    </span>
                    <StatusBadge status={salon.status} t={t} />
                    <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/business/new" className={buttonVariants({ variant: 'outline', className: 'justify-self-start' })}>{t('home.register')}</Link>
          </section>
        </div>
      </div>
    </div>
  );
}
