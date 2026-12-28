import 'server-only';
import { cache } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@ketedei/types';
import { must } from '@/lib/api/errors';
import { userClient } from '@/lib/supabase';

type Db = SupabaseClient<Database>;
type Range = { from: string; to: string };

// The shape the database functions build. Their tests check it.
export type SalonReport = {
  taken: number; taken_mobile: number; taken_before: number; completed: number; cancelled: number; no_show: number; walk_in: number;
  unpaid: number; unpaid_total: number; waiting: number;
  days: { date: string; taken: number; completed: number }[];
  barbers: { name: string; completed: number; taken: number }[];
  services: { name: string; name_bn: string | null; times: number; listed: number }[];
};
export type PlatformReport = {
  salons_live: number; salons_pending: number; accounts: number; accounts_new: number; complaints_open: number; subscriptions_late: number;
  bookings: number; completed: number; cancelled: number; no_show: number; walk_in: number; taken: number; fees: number;
  days: { date: string; bookings: number; taken: number; fees: number }[];
};

export const salonReport = async (db: Db, salonId: string, { from, to }: Range) =>
  must(await db.rpc('salon_report', { p_salon_id: salonId, p_from: from, p_to: to })) as unknown as SalonReport;
export const platformReport = async (db: Db, { from, to }: Range) => must(await db.rpc('admin_report', { p_from: from, p_to: to })) as unknown as PlatformReport;
export const salonRows = async (db: Db, { from, to }: Range) => must(await db.rpc('admin_salon_report', { p_from: from, p_to: to }));

export const dhakaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });

export const platformSettings = cache(async () => must(await (await userClient()).from('platform_settings').select('*').single()));
