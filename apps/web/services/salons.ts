import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, SalonStatus } from '@ketedei/types';
import { must } from '@/lib/api/errors';
import { getUser, userClient } from '@/lib/supabase';
import { uuid, type SalonSearch } from '@ketedei/validation';

type Db = SupabaseClient<Database>;

export const PAGE_SIZE = 20;

// PostgreSQL cannot mark a composite type's columns as required; only these six can really be null.
type Card = Database['public']['CompositeTypes']['salon_card'];
type Nullable = 'name_bn' | 'description' | 'cover_path' | 'min_price' | 'distance_km' | 'rating';
export type FoundSalon = { [K in keyof Card]: K extends Nullable ? Card[K] : NonNullable<Card[K]> };


export async function searchSalons(db: Db, search: SalonSearch) {
  const rows = must(await db.rpc('search_salons', {
    p_query: search.q, p_district_id: search.district, p_audience: search.audience, p_category: search.category, p_open_now: search.open === '1',
    p_lat: search.lat, p_lng: search.lng, p_offset: search.offset,
  })) as FoundSalon[];
  return { salons: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE };
}

export const salonsById = async (db: Db, ids: string[]) => (ids.length ? (must(await db.rpc('salons_by_id', { p_ids: ids })) as FoundSalon[]) : []);

export const getSalonBySlug = cache(async (slug: string) => {
  const db = await userClient();
  const { data, error } = await db.from('salons')
    .select('*, district:districts(name, name_bn), services(*), business_hours(*), barbers(id)')
    .eq('slug', slug).eq('barbers.is_active', true).is('barbers.archived_at', null).eq('services.is_active', true).is('services.archived_at', null)
    .order('price_bdt', { referencedTable: 'services' }).maybeSingle();
  if (error) throw error;
  return data;
});

export const listReviews = async (db: Db, salonId: string, limit = 20, offset = 0) =>
  must(await db.from('reviews').select('id, author_name, rating, comment, created_at').eq('salon_id', salonId).eq('status', 'published')
    .order('created_at', { ascending: false }).order('id').range(offset, offset + limit - 1));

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

export const listBarbers = async (db: Db, salonId: string) =>
  must(await db.from('barbers').select('*, barber_services(service_id), barber_shifts(*), barber_time_off(id, off_on)')
    .eq('salon_id', salonId).is('archived_at', null).order('created_at').order('display_name'));
export type BarberDetail = Awaited<ReturnType<typeof listBarbers>>[number];

export const businessDate = async (db: Db, salonId: string) => must(await db.rpc('salon_business_date', { p_salon_id: salonId }));

export async function favouriteIds(db: Db, userId: string | undefined) {
  if (!userId) return new Set<string>();
  return new Set(must(await db.from('favorites').select('salon_id').eq('profile_id', userId)).map((f) => f.salon_id));
}
