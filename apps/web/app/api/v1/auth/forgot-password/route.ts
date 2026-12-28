import { forgotPasswordSchema } from '@ketedei/validation';
import { limit, route } from '@/lib/api/route';

// Always answers the same way, so it cannot be used to find out who has an account.
export const POST = route(
  { auth: false, body: forgotPasswordSchema, limit: { name: 'forgot-ip', max: 10, seconds: 3600 } },
  async ({ db, body }) => {
    await limit('forgot-email', body.email, 3, 3600);
    const { error } = await db.auth.resetPasswordForEmail(body.email);
    if (error) console.error('[api] password reset email failed', error.code);
  },
);
