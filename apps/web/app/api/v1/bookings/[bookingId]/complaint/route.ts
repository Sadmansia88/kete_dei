import { complaintSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ body: complaintSchema, limit: { name: 'complaint', max: 5, seconds: 3600 } }, async ({ db, body, params }) => ({
  id: must(await db.rpc('submit_complaint', { p_booking_id: params.bookingId!, p_body: body.body })) }));
