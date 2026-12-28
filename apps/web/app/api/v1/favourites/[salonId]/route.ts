import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PUT = route({}, async ({ db, user, params }) => {
  const { error } = await db.from('favorites').insert({ profile_id: user!.id, salon_id: params.salonId! });
  if (error && error.code !== '23505') throw error; // already saved is fine
});
export const DELETE = route({}, async ({ db, user, params }) =>
  mustSucceed(await db.from('favorites').delete().eq('profile_id', user!.id).eq('salon_id', params.salonId!)));
