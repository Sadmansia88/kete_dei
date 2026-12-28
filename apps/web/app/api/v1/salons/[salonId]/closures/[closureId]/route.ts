import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const DELETE = route({}, async ({ db, params }) => {
  must(await db.from('salon_closures').delete().eq('id', params.closureId!).eq('salon_id', params.salonId!).select('id').maybeSingle());
});
