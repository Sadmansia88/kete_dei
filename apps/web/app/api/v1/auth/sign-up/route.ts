import { signUpSchema } from '@ketedei/validation';
import { limit, route } from '@/lib/api/route';

export const POST = route(
  { auth: false, body: signUpSchema, limit: { name: 'signup-ip', max: 10, seconds: 3600 } },
  async ({ db, body }) => {
    await limit('signup-email', body.email, 5, 3600);
    const { email, password, full_name, phone, locale, as } = body;
    const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name, phone, locale, as } } });
    if (error) throw error;
    return { confirmed: data.session !== null };
  },
);
