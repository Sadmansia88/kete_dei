import { salonProfileSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PATCH = route({ body: salonProfileSchema }, async ({ db, body, params }) =>
  must(await db.from('salons').update(body).eq('id', params.salonId!).select('*').maybeSingle()));
