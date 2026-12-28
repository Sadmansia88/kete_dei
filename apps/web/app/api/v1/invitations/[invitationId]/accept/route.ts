import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({}, async ({ db, params }) => ({
  salon_id: must(await db.rpc('accept_invitation', { p_invitation_id: params.invitationId! })),
}));
