import { rescheduleSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ notifies: true, body: rescheduleSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.rpc('reschedule_booking', { p_booking_id: params.bookingId!, p_date: body.date, p_starts_at: body.starts_at })));
