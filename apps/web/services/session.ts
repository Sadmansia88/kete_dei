import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { must } from '@/lib/api/errors';
import { getUser, userClient } from '@/lib/supabase';

export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const { data } = await (await userClient()).from('profiles').select('*').eq('id', user.id).maybeSingle();
  return data;
});

export async function requireProfile() {
  const [user, profile] = await Promise.all([getUser(), getProfile()]);
  if (!user || !profile) redirect('/login');
  return { user, profile, db: await userClient() };
}

/** Sign-up leaves out a number that another account already has. It is said here, after the email is confirmed, so the sign-up form cannot be used to find out whose number is registered. */
export async function phoneWasDropped() {
  const [user, profile] = await Promise.all([getUser(), getProfile()]);
  return Boolean(profile && !profile.phone && user?.user_metadata.phone);
}

export async function requireSuperAdmin() {
  const session = await requireProfile();
  if (session.profile.platform_role !== 'super_admin') notFound();
  return session;
}

export async function getMyWork() {
  const { user, db } = await requireProfile();
  const [salons, invitations] = await Promise.all([
    db.from('salon_members').select('role, salon:salons(id, name, name_bn, status, area)').eq('profile_id', user.id).order('created_at'),
    db.rpc('my_invitations'),
  ]);
  return { salons: must(salons), invitations: must(invitations) };
}

export async function countUnread(profileId: string): Promise<number> {
  const { count } = await (await userClient()).from('notifications').select('id', { count: 'exact', head: true }).eq('profile_id', profileId).is('read_at', null);
  return count ?? 0;
}
