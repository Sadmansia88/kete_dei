import { answerComplaintSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PATCH = route({ notifies: true, body: answerComplaintSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.rpc('update_complaint', { p_complaint_id: params.complaintId!, p_status: body.status, p_resolution: body.resolution ?? undefined })));
