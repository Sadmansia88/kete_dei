import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { Toaster } from 'sonner';
import { I18nProvider } from '@/components/i18n-provider';
import { LiveProvider } from '@/components/live/live-provider';
import { NoticeListener } from '@/components/live/notice-listener';
import { SiteHeader } from '@/components/layout/site-header';
import { env } from '@/lib/env';
import { getI18n } from '@/lib/i18n';
import { getUser } from '@/lib/supabase';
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
  const user = await getUser();
  const theme = (await cookies()).get('theme')?.value;
  return (
    <html lang={locale} className={theme === 'dark' ? 'dark' : undefined} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: followDevice }} /></head>
      <body className="min-h-dvh">
        <I18nProvider locale={locale}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-3 focus:rounded-md focus:bg-surface focus:p-3">{t('nav.skip')}</a>
          <SiteHeader />
          {/* The address and this key are public by design; what they can reach is decided by the signed-in person's rights. */}
          <LiveProvider url={env.supabaseUrl} apiKey={env.publishableKey}>
            {user && <NoticeListener key={user.id} userId={user.id} />}
            <main id="main" className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">{children}</main>
          </LiveProvider>
          <Toaster position="bottom-center" toastOptions={{ style: {
            background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 6, fontFamily: 'var(--font-sans)' } }} />
        </I18nProvider>
      </body>
    </html>
  );
}
