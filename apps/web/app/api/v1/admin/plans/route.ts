import { planSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

// A null id means a new plan; the generated types cannot say that a function argument may be null.
export const POST = route({ body: planSchema }, async ({ db, body }) => ({ id: must(await db.rpc('save_plan', { p_id: null as unknown as string, p_name: body.name, p_price: body.price, p_is_active: body.is_active })) }));
