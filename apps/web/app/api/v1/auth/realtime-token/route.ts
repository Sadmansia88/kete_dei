import { ApiFailure } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

/** Lets the page listen for live updates. This token ends within the hour; the one that renews a session never leaves the cookie. */
export const GET = route({ limit: { name: 'token', max: 60, seconds: 600 } }, async ({ db }) => {
  const { data } = await db.auth.getSession();
  if (!data.session) throw new ApiFailure('not_authenticated', 401);
  return { token: data.session.access_token, expires_at: data.session.expires_at ?? 0 };
});
