import Link from 'next/link';
import { Bell, Menu } from 'lucide-react';
import { formatNumber } from '@ketedei/business-logic';
import { LogoMark } from '@/components/logo';
import { buttonVariants } from '@/components/ui/button';
import { getI18n } from '@/lib/i18n';
import { countUnread, getProfile } from '@/services/session';
import { PreferenceControls, SignOutButton } from './header-controls';

export async function SiteHeader() {
  const [{ t, locale }, profile] = await Promise.all([getI18n(), getProfile()]);
  const unread = profile ? await countUnread(profile.id) : 0;
  const link = 'rounded-md px-3 py-2 text-sm font-medium hover:bg-sunken';
  const items = (
    <>
      <Link href="/salons" className={link}>{t('nav.salons')}</Link>
      {profile ? (
        <>
 <Link href="/bookings" className={link}>{t('nav.bookings')}</Link>
          <Link href="/account" className={link}>{t('nav.account')}</Link>
          {profile.platform_role === 'super_admin' && <Link href="/admin" className={link}>{t('nav.admin')}</Link>}
          <SignOutButton />
        </>
      ) : (
        <>
          <Link href="/login?as=salon" className={link}>{t('nav.business')}</Link>
          <Link href="/login" className={link}>{t('nav.signin')}</Link>
        </>
      )}
    </>
  );
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="mr-auto flex items-center gap-2 whitespace-nowrap font-heading text-xl font-extrabold tracking-tight"><LogoMark />{t('brand')}</Link>
        <nav aria-label={t('nav.menu')} className="hidden items-center gap-1 md:flex">{items}</nav>
        {profile && (
          <Link href="/notifications" className="relative grid size-10 shrink-0 place-items-center rounded-md hover:bg-sunken" aria-label={unread ? t('nav.notifications.count', { n: formatNumber(unread, locale) }) : t('nav.notifications')}>
            <Bell className="size-5" aria-hidden />
            {unread > 0 && <span aria-hidden className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-gold px-1 text-center text-xs leading-5 font-bold text-on-gold tabular-nums">{unread > 9 ? '9+' : formatNumber(unread, locale)}</span>}
          </Link>
        )}
        <PreferenceControls />
        {!profile && <span className="hidden md:block"><Link href="/register" className={buttonVariants({ size: 'sm' })}>{t('nav.signup')}</Link></span>}
        <details className="relative md:hidden">
          <summary className="grid size-10 cursor-pointer list-none place-items-center rounded-md hover:bg-sunken [&::-webkit-details-marker]:hidden">
            <Menu className="size-5" aria-hidden /><span className="sr-only">{t('nav.menu')}</span>
          </summary>
          <nav aria-label={t('nav.menu')} className="absolute right-0 z-30 mt-2 grid w-60 gap-1 rounded-lg border border-line bg-surface p-2">
            {items}
            {!profile && <Link href="/register" className={link}>{t('nav.signup')}</Link>}
          </nav>
        </details>
      </div>
    </header>
  );
}
