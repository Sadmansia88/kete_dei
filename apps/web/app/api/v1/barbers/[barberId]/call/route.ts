import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

/** Calls the next serial, or the same customer again if they have not come yet. */
export const POST = route({ notifies: true }, async ({ db, params }) => ({ booking_id: must(await db.rpc('call_next', { p_barber_id: params.barberId! })) }));
