import { reviewSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PUT = route({ notifies: true, body: reviewSchema }, async ({ db, body, params }) => ({
  id: must(await db.rpc('submit_review', { p_booking_id: params.bookingId!, p_rating: body.rating, p_comment: body.comment ?? undefined })) }));
