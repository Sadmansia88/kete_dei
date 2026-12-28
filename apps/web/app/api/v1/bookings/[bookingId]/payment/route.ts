import { paymentSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ body: paymentSchema }, async ({ db, body, params }) => ({
  id: must(await db.rpc('record_payment', { p_booking_id: params.bookingId!, p_amount: body.amount, p_method: body.method, p_note: body.note ?? undefined })) }));
