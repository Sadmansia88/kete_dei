import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({}, async ({ db, params }) => mustSucceed(await db.rpc('void_payment', { p_payment_id: params.paymentId! })));
