import { profileSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const GET = route({}, async ({ db, user }) => ({
  email: user!.email,
  profile: must(await db.from('profiles').select('*').eq('id', user!.id).maybeSingle()),
  salons: must(await db.from('salon_members').select('role, salon:salons(id, slug, name, name_bn, status)').eq('profile_id', user!.id)),
}));

export const PATCH = route({ body: profileSchema }, async ({ db, user, body }) =>
  must(await db.from('profiles').update(body).eq('id', user!.id).select('*').maybeSingle()));
