import { redirect } from 'next/navigation';
import { getMyWork, phoneWasDropped, requireProfile } from '@/services/session';

/** Everyone lands here after signing in and is sent to the page they work from. */
export default async function StartPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const [{ profile, user }, { salons, invitations }, query] = await Promise.all([requireProfile(), getMyWork(), searchParams]);
  const forSalon = (query.as ?? user.user_metadata.as) === 'salon';
  const [first] = salons;
  if (profile.platform_role === 'super_admin' && !(forSalon && first)) redirect('/admin');
  if (salons.length > 1 || (!first && invitations.length > 0)) redirect('/account'); // choose a salon, or accept the invitation
  if (first?.salon) redirect(`/business/${first.salon.id}`);
  if (forSalon) redirect('/business/new');
  redirect((await phoneWasDropped()) ? '/account' : '/salons');
}
