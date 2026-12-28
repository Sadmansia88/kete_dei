import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, SalonRole } from '@ketedei/types';
import { must } from '@/lib/api/errors';

type Db = SupabaseClient<Database>;
export const PEOPLE_PAGE = 50;
export type Page = { query: string; offset: number };
export type SalonRoleOf = { role: SalonRole; name: string; name_bn: string | null };

const args = ({ query, offset }: Page) => ({ p_query: query, p_offset: offset });
const page = <T,>(rows: T[]) => ({ rows: rows.slice(0, PEOPLE_PAGE), more: rows.length > PEOPLE_PAGE });

export const listSignIns = async (db: Db, at: Page) => page(must(await db.rpc('admin_sign_ins', args(at))));
export const listAccounts = async (db: Db, at: Page) => page(must(await db.rpc('admin_accounts', args(at))));
