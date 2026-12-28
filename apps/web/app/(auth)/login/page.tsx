import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getI18n } from '@/lib/i18n';
import { getUser } from '@/lib/supabase';
import { safeNext } from '@/lib/utils';
import { LoginForm } from './form';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('auth.signin.title') });

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; notice?: string }> }) {
  const [{ t }, query, user] = await Promise.all([getI18n(), searchParams, getUser()]);
  const next = safeNext(query.next);
  if (user) redirect(next);
  return (
    <>
      <h1 className="text-4xl">{t('auth.signin.title')}</h1>
      {query.notice === 'link_failed' && <p role="alert" className="border-l-4 border-danger pl-3">{t('auth.link_failed')}</p>}
      <LoginForm next={next} />
    </>
  );
}
