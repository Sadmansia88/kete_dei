import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getI18n } from '@/lib/i18n';
import { getUser } from '@/lib/supabase';
import { safeNext, signInAs } from '@/lib/utils';
import { AccountKind } from '../account-kind';
import { RegisterForm } from './form';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('auth.signup.title') });

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string; as?: string }> }) {
  const [query, user] = await Promise.all([searchParams, getUser()]);
  const as = signInAs(query.as);
  const next = safeNext(query.next, `/start?as=${as}`);
  if (user) redirect(next);
  return (
    <RegisterForm next={next} as={as} loginHref={query.next ? `/login?next=${encodeURIComponent(next)}` : `/login?as=${as}`}>
      {!query.next && <AccountKind page="/register" as={as} />}
    </RegisterForm>
  );
}
