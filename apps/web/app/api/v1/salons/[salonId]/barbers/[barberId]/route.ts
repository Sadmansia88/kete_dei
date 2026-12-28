import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@ketedei/types';
import { barberSchema, barberVisibilitySchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { saveBarber } from '@/services/barbers';

type Change = Database['public']['Tables']['barbers']['Update'];
const update = async (db: SupabaseClient<Database>, params: Record<string, string>, change: Change) =>
  must(await db.from('barbers').update(change).eq('id', params.barberId!).eq('salon_id', params.salonId!).is('archived_at', null).select('id').maybeSingle());

export const PUT = route({ body: barberSchema }, async ({ db, body, params }) => ({ id: must(await saveBarber(db, params.salonId!, params.barberId!, body)) }));
export const PATCH = route({ body: barberVisibilitySchema }, ({ db, body, params }) => update(db, params, body));
/** Archived, not erased. Unlinking the account frees it for another barber profile. */
export const DELETE = route({}, async ({ db, params }) => {
  await update(db, params, { archived_at: new Date().toISOString(), is_active: false, profile_id: null });
});
