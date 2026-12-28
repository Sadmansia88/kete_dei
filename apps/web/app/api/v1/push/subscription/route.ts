import { pushEndpointSchema, pushSubscriptionSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { pushKeys } from '@/lib/push';

export const GET = route({}, async () => ({ key: (await pushKeys()).public_key }));
export const PUT = route({ body: pushSubscriptionSchema }, async ({ db, body }) =>
  mustSucceed(await db.rpc('save_push_subscription', { p_endpoint: body.endpoint, p_p256dh: body.keys.p256dh, p_auth: body.keys.auth })));
export const DELETE = route({ body: pushEndpointSchema }, async ({ db, body }) =>
  mustSucceed(await db.rpc('delete_push_subscription', { p_endpoint: body.endpoint })));
