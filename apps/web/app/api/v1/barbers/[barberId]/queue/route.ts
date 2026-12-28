import { queuePauseSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

/** Pauses or reopens today's live serials for one barber. */
export const POST = route({ body: queuePauseSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.rpc('set_queue_paused', { p_barber_id: params.barberId!, p_paused: body.paused })));
