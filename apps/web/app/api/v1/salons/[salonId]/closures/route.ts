import { closureSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ body: closureSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.from('salon_closures').insert({ ...body, salon_id: params.salonId! })));
