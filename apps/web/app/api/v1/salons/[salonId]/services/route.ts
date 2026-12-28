import { serviceSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ body: serviceSchema }, async ({ db, body, params }) =>
  must(await db.from('services').insert({ ...body, salon_id: params.salonId! }).select('*').single()));
