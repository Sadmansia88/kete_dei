import { bookingStatusSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ notifies: true, body: bookingStatusSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.rpc('set_booking_status', { p_booking_id: params.bookingId!, p_status: body.status })));
