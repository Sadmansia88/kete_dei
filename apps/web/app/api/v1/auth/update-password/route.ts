import { updatePasswordSchema } from '@ketedei/validation';
import { route } from '@/lib/api/route';

export const POST = route({ body: updatePasswordSchema, limit: { name: 'password', max: 5, seconds: 900 } }, async ({ db, body }) => {
  const { error } = await db.auth.updateUser({ password: body.password });
  if (error) throw error;
  await db.auth.signOut({ scope: 'others' });
});
