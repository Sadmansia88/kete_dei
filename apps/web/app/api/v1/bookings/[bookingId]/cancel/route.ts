import { cancelSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ notifies: true, body: cancelSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.rpc('cancel_booking', { p_booking_id: params.bookingId!, p_reason: body.reason ?? undefined })));
