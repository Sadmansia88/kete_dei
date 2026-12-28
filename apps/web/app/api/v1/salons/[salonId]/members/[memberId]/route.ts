import { memberRoleSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PATCH = route({ body: memberRoleSchema }, async ({ db, body, params }) =>
  must(await db.from('salon_members').update(body)
    .eq('id', params.memberId!).eq('salon_id', params.salonId!).select('id, role').maybeSingle()));

export const DELETE = route({}, async ({ db, params }) => {
  must(await db.from('salon_members').delete()
    .eq('id', params.memberId!).eq('salon_id', params.salonId!).select('id').maybeSingle());
});
