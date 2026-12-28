import { walkInSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ body: walkInSchema }, async ({ db, body, params }) => ({
  id: must(await db.rpc('add_walk_in', {
    p_key: body.key, p_salon_id: params.salonId!, p_service_ids: body.service_ids, p_name: body.name,
    p_phone: body.phone ?? undefined, p_barber_id: body.barber_id ?? undefined,
  })),
}));
