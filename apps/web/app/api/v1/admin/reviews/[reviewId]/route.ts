import { moderateReviewSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PATCH = route({ body: moderateReviewSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.rpc('moderate_review', { p_review_id: params.reviewId!, p_status: body.status })));
