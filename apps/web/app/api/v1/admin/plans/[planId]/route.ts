import { planSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PATCH = route({ body: planSchema }, async ({ db, body, params }) => mustSucceed(await db.rpc('save_plan', { p_id: params.planId!, p_name: body.name, p_price: body.price, p_is_active: body.is_active })));
