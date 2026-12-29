import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { Toaster } from 'sonner';
import { formatBdPhone } from '@ketedei/business-logic';
import { I18nProvider } from '@/components/i18n-provider';
import { LiveProvider } from '@/components/live/live-provider';
import { NoticeListener } from '@/components/live/notice-listener';
import { BottomNav } from '@/components/layout/bottom-nav';
import { PageMotion } from '@/components/layout/page-motion';
import { LogoMark } from '@/components/logo';
import { SiteHeader } from '@/components/layout/site-header';
import { env } from '@/lib/env';
import { getI18n } from '@/lib/i18n';
import { getUser } from '@/lib/supabase';
import { platformSettings } from '@/services/reports';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { default: `${t('brand')} · ${t('tagline.1')} ${t('tagline.2')}`, template: `%s · ${t('brand')}` }, description: t('home.lead') };
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#171717' };

// Without a saved choice, follow the device before the first paint.
const followDevice = `if(!/(^|; )theme=/.test(document.cookie)&&matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  const [user, settings] = await Promise.all([getUser(), platformSettings().catch(() => null)]); // the site works without them
  const notice = settings && (locale === 'bn' ? settings.notice_bn ?? settings.notice : settings.notice ?? settings.notice_bn);
  const theme = (await cookies()).get('theme')?.value;
  return (
    <html lang={locale} className={theme === 'dark' ? 'dark' : undefined} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: followDevice }} /></head>
      <body className="min-h-dvh">
        <I18nProvider locale={locale}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-3 focus:rounded-md focus:bg-surface focus:p-3">{t('nav.skip')}</a>
          <Suspense><PageMotion /></Suspense>
          <SiteHeader />
          {notice && <aside aria-label={t('set.notice.label')} className="bg-gold px-4 py-2 text-center text-sm font-medium text-on-gold">{notice}</aside>}
          {/* The address and this key are public by design; what they can reach is decided by the signed-in person's rights. */}
          <LiveProvider url={env.supabaseUrl} apiKey={env.publishableKey}>
            {user && <NoticeListener key={user.id} userId={user.id} />}
            <main id="main" className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">{children}</main>
          </LiveProvider>
          <footer className="border-t border-line bg-sunken">
            <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-6 gap-y-2 px-4 py-8 sm:px-6">
              <p className="mr-auto flex items-center gap-2.5 self-center font-heading text-xl font-extrabold"><LogoMark className="size-10" />{t('brand')}</p>
              {(settings?.support_phone || settings?.support_email) && (
                <p className="flex flex-wrap gap-x-4 gap-y-1">
                  {t('set.help')}
                  {settings.support_phone && <a href={`tel:${settings.support_phone}`} className="underline tabular-nums">{formatBdPhone(settings.support_phone)}</a>}
                  {settings.support_email && <a href={`mailto:${settings.support_email}`} className="underline">{settings.support_email}</a>}
                </p>
              )}
              <p className="basis-full border-t border-line pt-4 text-sm text-muted">
                <span className="block font-semibold text-ink">{t('credit.by', { name: 'S M Sadman Al Siam' })}</span>{t('credit.from')}
              </p>
            </div>
          </footer>
          <BottomNav />
          <Toaster position="top-center" offset={76} mobileOffset={76} toastOptions={{ style: {
            background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 6, fontFamily: 'var(--font-sans)' } }} />
        </I18nProvider>
      </body>
    </html>
  );
}
