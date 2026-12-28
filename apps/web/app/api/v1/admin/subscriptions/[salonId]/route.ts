import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const DELETE = route({}, async ({ db, params }) => mustSucceed(await db.rpc('cancel_subscription', { p_salon_id: params.salonId! })));
