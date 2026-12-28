import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@ketedei/types';
import { serviceSchema, serviceVisibilitySchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

type Change = Database['public']['Tables']['services']['Update'];

const update = async (db: SupabaseClient<Database>, params: Record<string, string>, change: Change) =>
  must(await db.from('services').update(change)
    .eq('id', params.serviceId!).eq('salon_id', params.salonId!).is('archived_at', null).select('*').maybeSingle());

export const PUT = route({ body: serviceSchema }, ({ db, body, params }) => update(db, params, body));

/** Shows or hides the service without touching its details. */
export const PATCH = route({ body: serviceVisibilitySchema }, ({ db, body, params }) => update(db, params, body));

/** Archived, not erased: past bookings still refer to the service. */
export const DELETE = route({}, async ({ db, params }) => {
  await update(db, params, { archived_at: new Date().toISOString(), is_active: false });
});
