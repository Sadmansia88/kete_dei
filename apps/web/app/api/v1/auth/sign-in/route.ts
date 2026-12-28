import { signInSchema } from '@ketedei/validation';
import { limit, route } from '@/lib/api/route';

export const POST = route(
  { auth: false, body: signInSchema, limit: { name: 'signin-ip', max: 30, seconds: 900 } },
  async ({ db, body }) => {
    await limit('signin-email', body.email, 10, 900);
    const { error } = await db.auth.signInWithPassword(body);
    if (error) throw error;
  },
);
