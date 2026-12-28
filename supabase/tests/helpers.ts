import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';
import type { Database } from '../../packages/types/src/index';

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See docs/testing.md.`);
  return value;
};

export type Db = SupabaseClient<Database>;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const anon = (): Db => createClient<Database>(env('SUPABASE_URL'), env('SUPABASE_PUBLISHABLE_KEY'), options);
export const service = (): Db => createClient<Database>(env('SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), options);
export const pool = new pg.Pool({ connectionString: env('DATABASE_URL'), max: 30 });
export const sql = async <T extends object>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];

let n = 0;
/** Creates a real account and signs in through Supabase Auth. */
export async function person(name: string, meta: Record<string, unknown> = {}) {
  const email = `${name}-${Date.now()}-${n++}@test.ketedei.test`.toLowerCase().replace(/\s/g, '-');
  const password = 'test-password-123';
  const created = await service().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name, ...meta } });
  if (created.error) throw created.error;
  const db = anon();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { id: created.data.user.id, email, db };
}
export type Person = Awaited<ReturnType<typeof person>>;

export async function superAdmin() {
  const p = await person('Admin');
  await sql(`update profiles set platform_role = 'super_admin' where id = $1`, [p.id]);
  return p;
}

export const salonArgs = (name = 'Test Salon') => ({
  p_name: name, p_name_bn: '', p_description: '', p_audience: 'men' as const, p_phone: '+8801711000009', p_district_id: 18,
  p_area: 'Mirpur', p_address_line: 'Road 1, Section 10', p_contact_name: 'Owner Person', p_trade_license_no: 'SECRET-LICENCE',
});

export async function salonFor(owner: Person, approve = true) {
  const { data, error } = await owner.db.rpc('register_salon', salonArgs());
  if (error) throw error;
  if (approve) await sql(`update salons set status = 'approved' where id = $1`, [data.id]);
  return data.id;
}

/** Joins a person to a salon the way the app does: invitation, then acceptance. */
export async function join(owner: Person, salonId: string, member: Person, role: 'manager' | 'receptionist' | 'barber') {
  const { data, error } = await owner.db.from('salon_invitations')
    .insert({ salon_id: salonId, email: member.email, role, invited_by: owner.id }).select('id').single();
  if (error) throw error;
  const accepted = await member.db.rpc('accept_invitation', { p_invitation_id: data.id });
  if (accepted.error) throw accepted.error;
}

export async function booking(salonId: string, barberId: string | null, customerId: string | null, date = '2027-01-10') {
  const [row] = await sql<{ id: string }>(
    `insert into bookings (salon_id, barber_id, customer_id, mode, status, business_date, customer_name, customer_phone, total_bdt, duration_minutes)
     values ($1, $2, $3, 'live_serial', 'confirmed', $4, 'Private Customer', '+8801811111111', 250, 30) returning id`,
    [salonId, barberId, customerId, date]);
  return row!.id;
}
export async function barber(salonId: string, profileId: string | null = null) {
  const [row] = await sql<{ id: string }>(`insert into barbers (salon_id, profile_id, display_name) values ($1, $2, 'Barber') returning id`, [salonId, profileId]);
  return row!.id;
}

let phones = 0;
export const customer = (name = 'Customer') => person(name, { phone: `+88017${String(Date.now() % 1e6).padStart(6, '0')}${String(phones++ % 100).padStart(2, '0')}` });

/** A salon that opened an hour ago and closes in 22 hours, so tests pass at any time of day. */
export async function openSalon(owner: Person, barbers = 1, minutes = 30) {
  const id = await salonFor(owner);
  await sql(`update business_hours set opens_at = ((now() at time zone 'Asia/Dhaka') - interval '1 hour')::time(0),
             closes_at = ((now() at time zone 'Asia/Dhaka') - interval '2 hours')::time(0) where salon_id = $1`, [id]);
  const chairs = await Promise.all(Array.from({ length: barbers }, () => barber(id)));
  const [service] = await sql<{ id: string }>(`insert into services (salon_id, name, price_bdt, duration_minutes) values ($1, 'Haircut', 250, $2) returning id`, [id, minutes]);
  const [{ d }] = await sql<{ d: string }>(`select salon_business_date($1)::text as d`, [id]) as [{ d: string }];
  return { id, chairs, service: service!.id, today: d };
}
export type Open = Awaited<ReturnType<typeof openSalon>>;
export const serial = (who: Person, s: Open, extra: Record<string, unknown> = {}) =>
  who.db.rpc('create_booking', { p_key: randomUUID(), p_salon_id: s.id, p_service_ids: [s.service], p_mode: 'live_serial', ...extra });
export const appointment = (who: Person, s: Open, date: string, at: string, extra: Record<string, unknown> = {}) =>
  who.db.rpc('create_booking', { p_key: randomUUID(), p_salon_id: s.id, p_service_ids: [s.service], p_mode: 'appointment', p_date: date, p_starts_at: at, ...extra });
export const slots = async (s: Open, date: string, barberId?: string) =>
  ((await anon().rpc('get_available_slots', { p_salon_id: s.id, p_service_ids: [s.service], p_date: date, p_barber_id: barberId })).data ?? []).map((r) => new Date(r.starts_at).toISOString());
export const plus = (date: string, days: number) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);
export const ticket = async (who: Person, id: string) => (await who.db.rpc('get_ticket', { p_booking_id: id }).single()).data!;
export const minutesFromNow = (iso: string) => (Date.parse(iso) - Date.now()) / 60_000;

