import { locationSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PUT = route({ body: locationSchema }, async ({ db, body, params }) =>
  must(await db.from('salons').update(body).eq('id', params.salonId!).select('id').maybeSingle()));
