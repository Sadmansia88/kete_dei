import { readNoticesSchema } from '@ketedei/validation';
import { must, mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const GET = route({ limit: { name: 'read', max: 120, seconds: 60 } }, async ({ db, user }) =>
  must(await db.from('notifications').select('id, kind, salon_id, data, read_at, created_at').eq('profile_id', user!.id).order('created_at', { ascending: false }).limit(10)));

/** Marks everything up to a moment as read, so a notice that arrives meanwhile stays new. */
export const PATCH = route({ body: readNoticesSchema }, async ({ db, user, body }) =>
  mustSucceed(await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('profile_id', user!.id).is('read_at', null).lte('created_at', body.until)));
