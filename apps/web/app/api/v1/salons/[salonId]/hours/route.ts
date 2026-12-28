import { hoursSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PUT = route({ body: hoursSchema }, async ({ db, body, params }) => {
  mustSucceed(await db.rpc('set_business_hours', { p_salon_id: params.salonId!, p_hours: body.hours, p_force: body.force }));
});
