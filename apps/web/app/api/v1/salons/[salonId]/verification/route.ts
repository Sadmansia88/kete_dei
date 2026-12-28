import { verificationSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PATCH = route({ body: verificationSchema }, async ({ db, body, params }) =>
  must(await db.from('salon_verifications').update(body).eq('salon_id', params.salonId!).select('salon_id').maybeSingle()));

/** Sends a rejected salon back for review. */
export const POST = route({}, async ({ db, params }) => must(await db.rpc('resubmit_salon', { p_salon_id: params.salonId! })));
