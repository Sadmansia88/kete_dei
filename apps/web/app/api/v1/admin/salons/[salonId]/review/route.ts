import { reviewSalonSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ notifies: true, body: reviewSalonSchema }, async ({ db, body, params }) =>
  must(await db.rpc('review_salon', { p_salon_id: params.salonId!, p_decision: body.decision, p_reason: body.reason ?? undefined })));
