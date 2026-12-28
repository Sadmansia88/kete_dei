import { barberSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { saveBarber } from '@/services/barbers';

export const POST = route({ body: barberSchema }, async ({ db, body, params }) => ({ id: must(await saveBarber(db, params.salonId!, null, body)) }));
