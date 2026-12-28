import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const DELETE = route({}, async ({ db, params }) => {
  must(await db.from('salon_invitations').delete()
    .eq('id', params.invitationId!).eq('salon_id', params.salonId!).select('id').maybeSingle());
});
