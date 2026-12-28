import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getI18n } from '@/lib/i18n';
import { getUser } from '@/lib/supabase';
import { safeNext } from '@/lib/utils';
import { RegisterForm } from './form';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('auth.signup.title') });

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [query, user] = await Promise.all([searchParams, getUser()]);
  const next = safeNext(query.next);
  if (user) redirect(next);
  return <RegisterForm next={next} />;
}
