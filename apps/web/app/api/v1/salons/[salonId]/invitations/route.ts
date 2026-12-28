import { inviteSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route(
  { body: inviteSchema, limit: { name: 'invite', max: 30, seconds: 3600 } },
  async ({ db, body, params, user }) =>
    must(await db.from('salon_invitations').insert({ ...body, salon_id: params.salonId!, invited_by: user!.id }).select('id').single()),
);
