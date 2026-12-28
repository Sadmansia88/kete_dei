import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, SalonStatus } from '@ketedei/types';
import { must } from '@/lib/api/errors';
import { getUser, userClient } from '@/lib/supabase';
import { uuid } from '@ketedei/validation';

type Db = SupabaseClient<Database>;

export const listPublicSalons = async (db: Db) =>
  must(await db.from('salons')
    .select('id, slug, name, name_bn, description, audience, area, district:districts(name, name_bn)')
    .eq('status', 'approved').order('created_at', { ascending: false }).limit(24));

export const getSalonBySlug = cache(async (slug: string) => {
  const db = await userClient();
  const { data, error } = await db.from('salons')
    .select('*, district:districts(name, name_bn), services(*), business_hours(*)')
    .eq('slug', slug).eq('services.is_active', true).is('services.archived_at', null)
    .order('price_bdt', { referencedTable: 'services' }).maybeSingle();
  if (error) throw error;
  return data;
});

export const listDistricts = async () => must(await (await userClient()).from('districts').select('*').order('name'));

/** The signed-in user's view of one salon they belong to. Anyone else gets a 404, which reveals nothing. */
export const getMySalon = cache(async (salonId: string) => {
  const user = await getUser();
  if (!user) redirect('/login');
  if (!uuid.safeParse(salonId).success) notFound();
  const db = await userClient();
  const { data, error } = await db.from('salon_members')
    .select('id, role, salon:salons(*)').eq('salon_id', salonId).eq('profile_id', user.id).maybeSingle();
  if (error) throw error;
  if (!data?.salon) notFound();
  return { db, user, memberId: data.id, role: data.role, salon: data.salon };
});

export const listSalonServices = async (db: Db, salonId: string) =>
  must(await db.from('services').select('*').eq('salon_id', salonId).is('archived_at', null).order('created_at').order('name'));

export const listSalonsForReview = async (db: Db, status: SalonStatus) =>
  must(await db.from('salons')
    .select('*, district:districts(name, name_bn), salon_verifications(*), salon_members(role, profile:profiles(full_name, phone))')
    .eq('status', status).eq('salon_members.role', 'owner').order('created_at').limit(50));
