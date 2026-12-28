import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@ketedei/types';
import { uuid } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { userClient } from '@/lib/supabase';
import { requireProfile } from './session';

type Db = SupabaseClient<Database>;

const SHAPE = `id, mode, source, status, business_date, customer_name, customer_phone, customer_id, total_bdt, duration_minutes, cancel_reason, barber_id,
  salon:salons(id, slug, name, name_bn, phone, area, address_line, latitude, longitude),
  barber:barbers(display_name), items:booking_items(service_name, service:services(name, name_bn)),
  slot:appointment_slots(starts_at), ticket:queue_tickets(serial_number, status), payments(id, amount_bdt, method, status, note)` as const;

export async function listMyBookings() {
  const { user, db } = await requireProfile();
  return must(await db.from('bookings').select(SHAPE).eq('customer_id', user.id).order('business_date', { ascending: false }).order('created_at', { ascending: false }).limit(100));
}
export type BookingView = Awaited<ReturnType<typeof listMyBookings>>[number];

export const getMyBooking = cache(async (id: string) => {
  const { user, db } = await requireProfile();
  if (!uuid.safeParse(id).success) notFound();
  const { data, error } = await db.from('bookings').select(SHAPE).eq('id', id).eq('customer_id', user.id).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  const ticket = data.mode === 'live_serial' ? must(await db.rpc('get_ticket', { p_booking_id: id }))[0] ?? null : null;
  const [review, complaints] = await Promise.all([
    db.from('reviews').select('rating, comment, status').eq('booking_id', id).maybeSingle(),
    db.from('complaints').select('id, body, status, resolution, created_at').eq('booking_id', id).order('created_at', { ascending: false }).then(must),
  ]);
  if (review.error) throw review.error;
  return { booking: data, ticket, review: review.data, complaints, db };
});

export const listSalonDay = async (db: Db, salonId: string, date: string) =>
  must(await db.from('bookings').select(SHAPE).eq('salon_id', salonId).eq('business_date', date).order('created_at').limit(500));

export const barberOptions = async (salonId: string, services: string[]) =>
  must(await (await userClient()).rpc('get_barber_options', { p_salon_id: salonId, p_service_ids: services }));

export const availableSlots = async (db: Db, salonId: string, services: string[], date: string, barberId?: string) =>
  must(await db.rpc('get_available_slots', { p_salon_id: salonId, p_service_ids: services, p_date: date, p_barber_id: barberId })).map((s) => s.starts_at);
