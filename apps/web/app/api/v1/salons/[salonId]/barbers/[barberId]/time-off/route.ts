import { timeOffSchema } from '@ketedei/validation';
import { must, mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ body: timeOffSchema }, async ({ db, body, params }) =>
  mustSucceed(await db.from('barber_time_off').insert({ ...body, salon_id: params.salonId!, barber_id: params.barberId! })));
export const DELETE = route({ body: timeOffSchema }, async ({ db, body, params }) => {
  must(await db.from('barber_time_off').delete().eq('barber_id', params.barberId!).eq('salon_id', params.salonId!).eq('off_on', body.off_on).select('id').maybeSingle());
});
